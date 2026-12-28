import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { TalentPoolDetail } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { type Audience, TalentPoolService } from '../../core/api/talent-pool.service';
import { formatDate } from '../admin/admin-links';
import {
  certificationsLabel,
  daysLabel,
  jobTypeLabel,
  placeLabel,
  rolesLabel,
  shiftsLabel,
  workStatusLabel,
} from './talent-pool-labels';

/** One talent pool sign-up in full, for admins or employers (route `audience`). */
@Component({
  selector: 'br-talent-pool-entry-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './talent-pool-entry-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class TalentPoolEntryPage {
  private readonly talentPool = inject(TalentPoolService);
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly id = this.route.paramMap.get('id') ?? '';
  protected readonly audience: Audience =
    this.route.data['audience'] === 'admin' ? 'admin' : 'employer';
  protected readonly backLink = `/${this.audience}/talent-pool`;

  protected readonly entry = signal<TalentPoolDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly downloading = signal(false);
  protected readonly downloadError = signal('');

  protected readonly formatDate = formatDate;
  protected readonly rolesLabel = rolesLabel;
  protected readonly workStatusLabel = workStatusLabel;
  protected readonly jobTypeLabel = jobTypeLabel;
  protected readonly certificationsLabel = certificationsLabel;
  protected readonly daysLabel = daysLabel;
  protected readonly shiftsLabel = shiftsLabel;
  protected readonly placeLabel = placeLabel;

  constructor() {
    void this.load();
  }

  protected fullName(e: TalentPoolDetail): string {
    return [e.titlePrefix, e.firstName, e.middleName, e.lastName]
      .map((p) => p?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
  }

  protected yesNo(value: boolean | null): string {
    return value === null ? '—' : value ? 'Yes' : 'No';
  }

  /** Saves the resume file the person sent with the form. */
  protected async download(e: TalentPoolDetail): Promise<void> {
    if (this.downloading()) return;
    this.downloading.set(true);
    this.downloadError.set('');
    try {
      const blob = await this.talentPool.resume(this.audience, e.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = e.resumeFileName || 'resume';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      this.downloadError.set(
        `The resume could not be downloaded. ${toApiError(error).message}`,
      );
    } finally {
      this.downloading.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.entry.set(await this.talentPool.find(this.audience, this.id));
    } catch (error) {
      this.error.set(`This person could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
