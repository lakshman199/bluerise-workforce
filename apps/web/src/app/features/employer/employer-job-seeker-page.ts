import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CANDIDATE_NOTE_MAX,
  type EmployerCandidateRequest,
} from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { EmployerCompanyService } from '../../core/api/employer.service';
import { formatDate } from '../admin/admin-links';
import type { Resume } from '../job-seekers/resume-builder/resume-builder-data';
import { ResumePreview } from '../job-seekers/resume-builder/resume-preview';
import { resumeFromSaved } from '../job-seekers/resume-builder/saved-resume';

/** Employer only: one job seeker's resume, with the personal details already taken out. */
@Component({
  selector: 'br-employer-job-seeker-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResumePreview, RouterLink],
  templateUrl: './employer-job-seeker-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class EmployerJobSeekerPage {
  private readonly company = inject(EmployerCompanyService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly resume = signal<Resume | null>(null);
  protected readonly updatedAt = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly formatDate = formatDate;
  protected readonly request = signal<EmployerCandidateRequest | null>(null);
  protected readonly sending = signal(false);
  protected readonly requestError = signal('');
  protected readonly noteMax = CANDIDATE_NOTE_MAX;

  constructor() {
    void this.load();
  }

  protected async sendRequest(event: Event): Promise<void> {
    event.preventDefault();
    if (this.sending()) return;
    const note = String(new FormData(event.target as HTMLFormElement).get('note') ?? '');
    this.sending.set(true);
    this.requestError.set('');
    try {
      this.request.set(await this.company.requestCandidate(this.id, note));
    } catch (error) {
      this.requestError.set(`Your request was not sent. ${toApiError(error).message}`);
    } finally {
      this.sending.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      const found = await this.company.jobSeeker(this.id);
      this.resume.set(resumeFromSaved(found.resume));
      this.updatedAt.set(found.updatedAt);
      this.request.set(found.request);
    } catch (error) {
      this.error.set(`This job seeker could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
