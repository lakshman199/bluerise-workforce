import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AdminCompany, AdminUploadSummary } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { AreaNav } from '../talent-pool/area-nav';
import { formatDate } from './admin-links';

const PAGE_SIZE = 25;

/** Admin only: resumes employers uploaded for their people, newest first. */
@Component({
  selector: 'br-admin-uploads-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AreaNav],
  templateUrl: './admin-uploads-page.html',
  styleUrl: './admin-pages.scss',
})
export class AdminUploadsPage {
  private readonly admin = inject(AdminResumeService);

  protected readonly companies = signal<AdminCompany[]>([]);
  protected readonly items = signal<AdminUploadSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly searched = signal(false);
  protected readonly formatDate = formatDate;
  private search = { q: '', company: '' };

  constructor() {
    void this.load(false);
    void this.loadCompanies();
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    this.search = {
      q: String(form.get('q') ?? '').trim(),
      company: String(form.get('company') ?? ''),
    };
    this.searched.set(!!(this.search.q || this.search.company));
    void this.load(false);
  }

  /** The company dropdown applies straight away. */
  protected onCompanyChange(event: Event): void {
    (event.target as HTMLSelectElement).form?.requestSubmit();
  }

  protected loadMore(): void {
    void this.load(true);
  }

  private async loadCompanies(): Promise<void> {
    try {
      this.companies.set(await this.admin.companies());
    } catch {
      // The list still works without the filter.
    }
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.admin.uploads({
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
