import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  AdminCompany,
  AdminCompanyFilter,
  AdminResumeSummary,
} from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { JOB_CATEGORY_GROUPS } from '../job-seekers/resume-builder/resume-builder-data';
import { formatDate, safeVideoLink } from './admin-links';

const PAGE_SIZE = 25;

/** Admin only: every saved resume, newest first, with search and a category filter. */
@Component({
  selector: 'br-admin-resumes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './admin-resumes-page.html',
  styleUrl: './admin-pages.scss',
})
export class AdminResumesPage {
  private readonly adminResumes = inject(AdminResumeService);

  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  /** Companies for the Company filter; the list still works if these fail to load. */
  protected readonly companies = signal<AdminCompany[]>([]);
  protected readonly items = signal<AdminResumeSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** The search that produced the list, so "Load more" continues the same one. */
  private search: { q: string; category: string; company: AdminCompanyFilter | '' } = {
    q: '',
    category: '',
    company: '',
  };
  protected readonly searched = signal(false);
  protected readonly videoLink = safeVideoLink;
  protected readonly formatDate = formatDate;

  constructor() {
    void this.load(false);
    void this.loadCompanies();
  }

  /** Dropdowns apply straight away, without pressing Search. */
  protected onFilterChange(event: Event): void {
    (event.target as HTMLSelectElement).form?.requestSubmit();
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    this.search = {
      q: String(form.get('q') ?? '').trim(),
      category: String(form.get('category') ?? ''),
      company: companyFilter(form.get('company')),
    };
    this.searched.set(!!(this.search.q || this.search.category || this.search.company));
    void this.load(false);
  }

  private async loadCompanies(): Promise<void> {
    try {
      this.companies.set(await this.adminResumes.companies());
    } catch {
      // "Workers of any company" and "Not with any company" still work.
    }
  }

  protected loadMore(): void {
    void this.load(true);
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.adminResumes.list({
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

function companyFilter(value: FormDataEntryValue | null): AdminCompanyFilter | '' {
  return typeof value === 'string' ? value : '';
}
