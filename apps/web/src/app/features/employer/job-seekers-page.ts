import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AdminResumeSummary } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { TalentPoolService } from '../../core/api/talent-pool.service';
import { formatDate, safeVideoLink } from '../admin/admin-links';
import { JOB_CATEGORY_GROUPS } from '../job-seekers/resume-builder/resume-builder-data';
import { AreaNav } from '../talent-pool/area-nav';

const PAGE_SIZE = 25;

/** Employers: resumes job seekers saved in the BlueRise resume builder, newest first. */
@Component({
  selector: 'br-job-seekers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AreaNav],
  templateUrl: './job-seekers-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class JobSeekersPage {
  private readonly api = inject(TalentPoolService);

  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  protected readonly items = signal<AdminResumeSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly searched = signal(false);
  protected readonly formatDate = formatDate;
  protected readonly videoLink = safeVideoLink;
  private search = { q: '', category: '' };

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

  /** A new job category applies straight away. */
  protected onCategory(event: Event): void {
    (event.target as HTMLSelectElement).form?.requestSubmit();
  }

  protected loadMore(): void {
    void this.load(true);
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.api.jobSeekers({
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
