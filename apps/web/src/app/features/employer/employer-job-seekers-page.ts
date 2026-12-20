import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type JobSeekerSummary, OUTSIDE_US } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { EmployerCompanyService } from '../../core/api/employer.service';
import { formatDate } from '../admin/admin-links';
import { JOB_CATEGORY_GROUPS } from '../job-seekers/resume-builder/resume-builder-data';

const PAGE_SIZE = 25;

/**
 * Employer only: job seekers who are not any company's own people, newest first. The API
 * sends no names, contact details or photos for them.
 */
@Component({
  selector: 'br-employer-job-seekers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './employer-job-seekers-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class EmployerJobSeekersPage {
  private readonly company = inject(EmployerCompanyService);

  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  protected readonly items = signal<JobSeekerSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** True when the employer has not created their company profile yet. */
  protected readonly needsProfile = signal(false);
  private search = { q: '', category: '' };
  protected readonly searched = signal(false);
  protected readonly formatDate = formatDate;

  constructor() {
    void this.load(false);
  }

  protected place(state: string): string {
    if (state === OUTSIDE_US) return 'Outside the US';
    return state || '—';
  }

  protected years(value: string): string {
    if (!value || value === '0') return '';
    return `${value} ${value === '1' ? 'year' : 'years'}`;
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
      const page = await this.company.jobSeekers({
        ...this.search,
        limit: PAGE_SIZE,
        offset: more ? this.items().length : 0,
      });
      this.items.update((current) => (more ? [...current, ...page.items] : page.items));
      this.total.set(page.total);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 409) {
        this.needsProfile.set(true);
      } else {
        this.error.set(`The job seekers could not be loaded. ${apiError.message}`);
      }
    } finally {
      this.loading.set(false);
    }
  }
}
