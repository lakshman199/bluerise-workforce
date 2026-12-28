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
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { TalentPoolService } from '../../core/api/talent-pool.service';
import type { Resume } from '../job-seekers/resume-builder/resume-builder-data';
import { ResumePreview } from '../job-seekers/resume-builder/resume-preview';
import { resumeFromSaved } from '../job-seekers/resume-builder/saved-resume';
import { formatDate, safeVideoLink } from './admin-links';

/**
 * One saved resume, in the same BlueRise layout the job seeker sees. For admins
 * (`/admin/resumes/:id`) and, with route data `audience: 'employer'`, employers
 * (`/employer/job-seekers/:id`).
 */
@Component({
  selector: 'br-admin-resume-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResumePreview, RouterLink],
  templateUrl: './admin-resume-page.html',
  styleUrl: './admin-pages.scss',
})
export class AdminResumePage {
  private readonly adminResumes = inject(AdminResumeService);
  private readonly employerApi = inject(TalentPoolService);
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly id = this.route.paramMap.get('id') ?? '';
  protected readonly forEmployer = this.route.data?.['audience'] === 'employer';
  protected readonly backLink = this.forEmployer
    ? '/employer/job-seekers'
    : '/admin/resumes';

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
      const detail = this.forEmployer
        ? await this.employerApi.jobSeeker(this.id)
        : await this.adminResumes.get(this.id);
      this.resume.set(resumeFromSaved(detail.resume));
      this.updatedAt.set(detail.updatedAt);
      if (detail.hasPhoto) {
        try {
          const blob = this.forEmployer
            ? await this.employerApi.jobSeekerPhoto(this.id)
            : await this.adminResumes.photo(this.id);
          this.photo.set(URL.createObjectURL(blob));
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
