import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { toApiError } from '../../core/api/api-error';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { EmployerUploadsService } from '../../core/api/employer-uploads.service';
import { formatDate } from '../admin/admin-links';
import type { Resume } from '../job-seekers/resume-builder/resume-builder-data';
import { ResumePreview } from '../job-seekers/resume-builder/resume-preview';
import { resumeFromUpload } from './uploaded-resume';

/**
 * One uploaded resume in the BlueRise layout, without photo or video. The same page
 * serves employers (`/employer/uploads/:id`, their own uploads only) and admins
 * (`/admin/uploads/:id`, route data `admin: true`).
 */
@Component({
  selector: 'br-uploaded-resume-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResumePreview, RouterLink],
  templateUrl: './uploaded-resume-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class UploadedResumePage {
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly employer = inject(EmployerUploadsService);
  private readonly admin = inject(AdminResumeService);
  private readonly id = this.route.paramMap.get('id') ?? '';

  protected readonly forAdmin = this.route.data['admin'] === true;
  protected readonly backLink = this.forAdmin ? '/admin/uploads' : '/employer';
  protected readonly resume = signal<Resume | null>(null);
  protected readonly fileName = signal('');
  protected readonly company = signal('');
  protected readonly uploadedAt = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly formatDate = formatDate;

  constructor() {
    void this.load();
  }

  protected name(r: Resume): string {
    return [r.first.trim(), r.last.trim()].filter(Boolean).join(' ');
  }

  protected print(): void {
    window.print();
  }

  private async load(): Promise<void> {
    try {
      const found = this.forAdmin
        ? await this.admin.upload(this.id)
        : await this.employer.get(this.id);
      this.resume.set(resumeFromUpload(found.text, found.parsed));
      this.fileName.set(found.fileName);
      this.uploadedAt.set(found.uploadedAt);
      if ('company' in found && typeof found.company === 'string') {
        this.company.set(found.company);
      }
    } catch (error) {
      this.error.set(`This resume could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
