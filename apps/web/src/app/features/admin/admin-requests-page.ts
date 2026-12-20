import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type AdminCandidateRequest,
  CANDIDATE_REQUEST_STATUSES,
  type CandidateRequestStatus,
} from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { dialCode } from '../../core/phone/phone-countries';
import { formatPhone } from '../../core/phone/phone-format';
import { formatDate } from './admin-links';

const PAGE_SIZE = 25;

export const STATUS_LABELS: Readonly<Record<CandidateRequestStatus, string>> = {
  new: 'New',
  contacted: 'Contacted',
  placed: 'Placed',
  closed: 'Closed',
};

/**
 * Admin only: employers asking BlueRise for job seekers they saw without personal
 * details. Admins contact both sides themselves and track each request's status here.
 */
@Component({
  selector: 'br-admin-requests-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './admin-requests-page.html',
  styleUrl: './admin-pages.scss',
})
export class AdminRequestsPage {
  private readonly admin = inject(AdminResumeService);

  protected readonly statuses = CANDIDATE_REQUEST_STATUSES;
  protected readonly labels = STATUS_LABELS;
  protected readonly items = signal<AdminCandidateRequest[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** The ID of the request whose status is being saved. */
  protected readonly saving = signal<string | null>(null);
  protected readonly saved = signal('');
  protected readonly formatDate = formatDate;
  private status: CandidateRequestStatus | '' = '';

  constructor() {
    void this.load(false);
  }

  protected companyPhone(item: AdminCandidateRequest): string {
    const phone = item.company.phone?.trim() ?? '';
    if (!phone) return '';
    return [dialCode(item.company.phoneCountry ?? ''), formatPhone(phone)]
      .filter(Boolean)
      .join(' ');
  }

  protected companyPlace(item: AdminCandidateRequest): string {
    return [item.company.city, item.company.state].filter(Boolean).join(', ');
  }

  protected onStatusFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.status = isStatus(value) ? value : '';
    void this.load(false);
  }

  protected async setStatus(item: AdminCandidateRequest, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const value = select.value;
    if (!isStatus(value) || value === item.status) return;
    this.saving.set(item.id);
    this.saved.set('');
    this.error.set('');
    try {
      const updated = await this.admin.setRequestStatus(item.id, value);
      this.items.update((all) => all.map((i) => (i.id === item.id ? updated : i)));
      this.saved.set(`Status set to ${STATUS_LABELS[value]}.`);
    } catch (error) {
      select.value = item.status;
      this.error.set(`The status was not saved. ${toApiError(error).message}`);
    } finally {
      this.saving.set(null);
    }
  }

  protected loadMore(): void {
    void this.load(true);
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.admin.candidateRequests({
        status: this.status,
        limit: PAGE_SIZE,
        offset: more ? this.items().length : 0,
      });
      this.items.update((current) => (more ? [...current, ...page.items] : page.items));
      this.total.set(page.total);
    } catch (error) {
      this.error.set(`The requests could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}

function isStatus(value: string): value is CandidateRequestStatus {
  return (CANDIDATE_REQUEST_STATUSES as readonly string[]).includes(value);
}
