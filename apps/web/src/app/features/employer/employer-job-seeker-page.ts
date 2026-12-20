import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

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

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const found = await this.company.jobSeeker(this.id);
      this.resume.set(resumeFromSaved(found.resume));
      this.updatedAt.set(found.updatedAt);
    } catch (error) {
      this.error.set(`This job seeker could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
