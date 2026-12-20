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
import { EmployerCompanyService } from '../../core/api/employer.service';
import { formatDate, safeVideoLink } from '../admin/admin-links';
import type { Resume } from '../job-seekers/resume-builder/resume-builder-data';
import { ResumePreview } from '../job-seekers/resume-builder/resume-preview';
import { resumeFromSaved } from '../job-seekers/resume-builder/saved-resume';

/** Employer only: the whole resume of one of their approved people, contact details too. */
@Component({
  selector: 'br-employer-member-resume-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResumePreview, RouterLink],
  templateUrl: './employer-member-resume-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class EmployerMemberResumePage {
  private readonly company = inject(EmployerCompanyService);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly name = signal('');
  protected readonly resume = signal<Resume | null>(null);
  protected readonly updatedAt = signal('');
  protected readonly photo = signal('');
  protected readonly loading = signal(true);
  /** True when the person is approved but has not saved a resume yet. */
  protected readonly noResume = signal(false);
  protected readonly error = signal('');
  protected readonly formatDate = formatDate;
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
      const found = await this.company.memberResume(this.id);
      this.name.set(found.name);
      if (!found.resume) {
        this.noResume.set(true);
        return;
      }
      this.resume.set(resumeFromSaved(found.resume));
      this.updatedAt.set(found.updatedAt ?? '');
      if (found.hasPhoto) {
        try {
          this.photo.set(URL.createObjectURL(await this.company.memberPhoto(this.id)));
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
