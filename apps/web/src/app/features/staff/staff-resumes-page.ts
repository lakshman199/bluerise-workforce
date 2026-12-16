import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { StaffResumeSummary } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { StaffResumeService } from '../../core/api/staff-resume.service';
import { JOB_CATEGORY_GROUPS } from '../job-seekers/resume-builder/resume-builder-data';
import { formatDate, safeVideoLink } from './staff-links';

const PAGE_SIZE = 25;

/** Staff only: every saved resume, newest first, with search and a category filter. */
@Component({
  selector: 'br-staff-resumes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './staff-resumes-page.html',
  styleUrl: './staff-pages.scss',
})
export class StaffResumesPage {
  private readonly staffResumes = inject(StaffResumeService);

  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  protected readonly items = signal<StaffResumeSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** The search that produced the list, so "Load more" continues the same one. */
  private search = { q: '', category: '' };
  protected readonly searched = signal(false);
  protected readonly videoLink = safeVideoLink;
  protected readonly formatDate = formatDate;

  constructor() {
    void this.load(false);
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    this.search = {
      q: String(form.get('q') ?? '').trim(),
      category: String(form.get('category') ?? ''),
    };
    this.searched.set(!!(this.search.q || this.search.category));
    void this.load(false);
  }

  protected loadMore(): void {
    void this.load(true);
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.staffResumes.list({
        ...this.search,
        limit: PAGE_SIZE,
        offset: more ? this.items().length : 0,
      });
      this.items.update((current) => (more ? [...current, ...page.items] : page.items));
      this.total.set(page.total);
    } catch (error) {
      this.error.set(`The resumes could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
