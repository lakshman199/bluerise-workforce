import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type EmployerUploadSummary, UPLOAD_TEXT_MAX } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { EmployerUploadsService } from '../../core/api/employer-uploads.service';
import { formatDate } from '../admin/admin-links';
import { ResumeTextExtractor } from '../job-seekers/resume-builder/resume-text-extractor.service';
import { AreaNav } from '../talent-pool/area-nav';

const PAGE_SIZE = 25;
/** How often a file is retried when the API says "too many requests". */
const BUSY_RETRIES = 3;
const BUSY_WAIT_MS = 5_000;

type UploadStatus = 'waiting' | 'reading' | 'saved' | 'replaced' | 'failed';

export interface UploadItem {
  key: number;
  name: string;
  status: UploadStatus;
  message: string;
}

/** Wait helper, replaceable in tests. */
export const pause = {
  ms: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
};

/**
 * Employer only: upload a folder (or a few files) of PDF and Word resumes for the
 * employer's own people. Each file is read in the browser, then sent to the API one at a
 * time, where Gemini reads it. Only the employer and BlueRise admins see these resumes.
 */
@Component({
  selector: 'br-employer-uploads-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AreaNav],
  templateUrl: './employer-uploads-page.html',
  styleUrls: ['../admin/admin-pages.scss', './employer-uploads-page.scss'],
})
export class EmployerUploadsPage {
  private readonly uploads = inject(EmployerUploadsService);
  private readonly extractor = inject(ResumeTextExtractor);
  private readonly stop = new AbortController();

  protected readonly queue = signal<UploadItem[]>([]);
  protected readonly working = signal(false);
  protected readonly skipped = signal(0);
  protected readonly dragging = signal(false);
  protected readonly progress = computed(() => {
    const items = this.queue();
    const done = items.filter((i) => i.status !== 'waiting' && i.status !== 'reading');
    const failed = items.filter((i) => i.status === 'failed').length;
    return { done: done.length, total: items.length, failed };
  });

  protected readonly items = signal<EmployerUploadSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly searched = signal(false);
  protected readonly formatDate = formatDate;
  private search = '';
  private nextKey = 1;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop.abort());
    void this.load(false);
  }

  protected onPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    void this.add(files);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    void this.add([...(event.dataTransfer?.files ?? [])]);
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    this.search = String(
      new FormData(event.target as HTMLFormElement).get('q') ?? '',
    ).trim();
    this.searched.set(!!this.search);
    void this.load(false);
  }

  protected loadMore(): void {
    void this.load(true);
  }

  protected async remove(item: EmployerUploadSummary): Promise<void> {
    const label = item.name || item.fileName;
    if (!window.confirm(`Delete the resume of ${label}? This cannot be undone.`)) return;
    try {
      await this.uploads.remove(item.id);
      this.items.update((all) => all.filter((i) => i.id !== item.id));
      this.total.update((n) => Math.max(0, n - 1));
    } catch (error) {
      this.error.set(`The resume was not deleted. ${toApiError(error).message}`);
    }
  }

  /** Adds PDF and Word files to the queue and reads them one at a time. */
  private async add(files: File[]): Promise<void> {
    const resumes = files.filter((f) => /\.(pdf|docx)$/i.test(f.name));
    this.skipped.update((n) => n + files.length - resumes.length);
    if (!resumes.length) return;
    const added = resumes.map((file) => ({
      file,
      item: {
        key: this.nextKey++,
        name: file.webkitRelativePath || file.name,
        status: 'waiting' as UploadStatus,
        message: '',
      },
    }));
    this.queue.update((q) => [...q, ...added.map((a) => a.item)]);
    if (this.working()) {
      this.pending.push(...added);
      return;
    }
    this.pending = added;
    this.working.set(true);
    try {
      while (this.pending.length && !this.stop.signal.aborted) {
        const next = this.pending.shift()!;
        await this.read(next.file, next.item.key);
      }
    } finally {
      this.working.set(false);
      if (!this.stop.signal.aborted) void this.load(false);
    }
  }

  private pending: { file: File; item: UploadItem }[] = [];

  private async read(file: File, key: number): Promise<void> {
    this.setStatus(key, 'reading', '');
    const text = await this.extractor.extract(file, this.stop.signal);
    if (this.stop.signal.aborted) return;
    if (!text) {
      this.setStatus(
        key,
        'failed',
        'No text found in this file. It may be a scanned picture of a resume.',
      );
      return;
    }
    for (let attempt = 0; ; attempt += 1) {
      try {
        const saved = await this.uploads.upload(
          file.name,
          text.slice(0, UPLOAD_TEXT_MAX),
        );
        const who = saved.name || 'resume';
        this.setStatus(
          key,
          saved.replaced ? 'replaced' : 'saved',
          (saved.replaced ? `Updated ${who} (same email as before)` : `Saved ${who}`) +
            (saved.invitedNow ? ', invitation emailed' : ''),
        );
        return;
      } catch (error) {
        const apiError = toApiError(error);
        if (apiError.status === 429 && attempt < BUSY_RETRIES) {
          await pause.ms(BUSY_WAIT_MS);
          continue;
        }
        this.setStatus(key, 'failed', failureMessage(apiError.status, apiError.message));
        if (apiError.status === 503) this.failRest(failureMessage(503, ''));
        return;
      }
    }
  }

  /** Resume reading is switched off: say so for every file still waiting. */
  private failRest(message: string): void {
    const keys = new Set(this.pending.map((p) => p.item.key));
    this.pending = [];
    this.queue.update((q) =>
      q.map((i) => (keys.has(i.key) ? { ...i, status: 'failed', message } : i)),
    );
  }

  private setStatus(key: number, status: UploadStatus, message: string): void {
    this.queue.update((q) =>
      q.map((i) => (i.key === key ? { ...i, status, message } : i)),
    );
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.uploads.list({
        q: this.search,
        limit: PAGE_SIZE,
        offset: more ? this.items().length : 0,
      });
      this.items.update((current) => (more ? [...current, ...page.items] : page.items));
      this.total.set(page.total);
    } catch (error) {
      this.error.set(`Your resumes could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}

function failureMessage(status: number, message: string): string {
  if (status === 503)
    return 'Resume reading is switched off right now. Please try again later.';
  if (status === 502) return 'This resume could not be read. Please try this file again.';
  if (status === 429)
    return 'Too many resumes at once. Please try this file again in a minute.';
  return message || 'This resume was not saved.';
}
