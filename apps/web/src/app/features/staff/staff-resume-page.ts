import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { toApiError } from '../../core/api/api-error';
import { StaffResumeService } from '../../core/api/staff-resume.service';
import type { Resume } from '../job-seekers/resume-builder/resume-builder-data';
import { ResumePreview } from '../job-seekers/resume-builder/resume-preview';
import { resumeFromSaved } from '../job-seekers/resume-builder/saved-resume';
import { formatDate, safeVideoLink } from './staff-links';

/** Staff only: one saved resume, in the same BlueRise layout the job seeker sees. */
@Component({
  selector: 'br-staff-resume-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResumePreview, RouterLink],
  templateUrl: './staff-resume-page.html',
  styleUrl: './staff-pages.scss',
})
export class StaffResumePage {
  private readonly staffResumes = inject(StaffResumeService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly resume = signal<Resume | null>(null);
  protected readonly updatedAt = signal('');
  protected readonly photo = signal('');
  protected readonly loading = signal(true);
  protected readonly formatDate = formatDate;
  protected readonly error = signal('');

  protected readonly name = computed(() => {
    const r = this.resume();
    return r ? [r.first.trim(), r.last.trim()].filter(Boolean).join(' ') : '';
  });
  protected readonly videoLink = computed(() =>
    safeVideoLink(this.resume()?.videoLink ?? ''),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.photo()) URL.revokeObjectURL(this.photo());
    });
    void this.load();
  }

  protected print(): void {
    window.print();
  }

  private async load(): Promise<void> {
    try {
      const detail = await this.staffResumes.get(this.id);
      this.resume.set(resumeFromSaved(detail.resume));
      this.updatedAt.set(detail.updatedAt);
      if (detail.hasPhoto) {
        try {
          this.photo.set(URL.createObjectURL(await this.staffResumes.photo(this.id)));
        } catch {
          // The resume is still useful without its photo.
        }
      }
    } catch (error) {
      this.error.set(`This resume could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
