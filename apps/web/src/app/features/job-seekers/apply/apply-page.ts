import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  type AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  type ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  type CreateJobSeekerRequest,
  JOB_SEEKER_CERTIFICATIONS,
  JOB_SEEKER_DAYS,
  JOB_SEEKER_JOB_TYPES,
  JOB_SEEKER_ROLES,
  JOB_SEEKER_SHIFTS,
  JOB_SEEKER_TRAVEL_MILES,
  JOB_SEEKER_WORK_STATUSES,
  type JobSeekerCertification,
  type JobSeekerDay,
  type JobSeekerJobType,
  type JobSeekerRole,
  type JobSeekerShift,
  type JobSeekerTravelMiles,
  type JobSeekerWorkStatus,
  RESUME_ALLOWED_EXTENSIONS,
  RESUME_MAX_BYTES,
} from '@bluerise/shared-types';
import { finalize } from 'rxjs';

import { toApiError, type ApiError } from '../../../core/api/api-error';
import { JobSeekerService } from '../../../core/api/job-seeker.service';
import { emphasize } from '../../../shared/emphasize';
import {
  APPLY_CONSENT_LABEL,
  APPLY_ERROR_TITLE,
  APPLY_EYEBROW,
  APPLY_FIX_ERRORS,
  APPLY_HEADLINE,
  APPLY_INTRO,
  APPLY_RESUME_HINT,
  APPLY_SECTION_ABOUT,
  APPLY_SECTION_RESUME,
  APPLY_SECTION_WHEN,
  APPLY_SECTION_WORK,
  APPLY_SUBMITTING_LABEL,
  APPLY_SUBMIT_LABEL,
  APPLY_SUCCESS_AGAIN,
  APPLY_SUCCESS_BODY,
  APPLY_SUCCESS_TITLE,
} from './apply-content';

const PHONE_PATTERN = /^[+\d().\-\s]{7,32}$/;
const ZIP_PATTERN = /^\d{5}$/;

type ListField = 'roles' | 'certifications' | 'days' | 'shifts';

const atLeastOne: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  Array.isArray(control.value) && control.value.length > 0 ? null : { atLeastOne: true };

function optionalNumber(min: number, max: number): ValidatorFn {
  return (control) => {
    const raw = control.value as unknown;
    if (raw === null || raw === undefined || raw === '') {
      return null;
    }
    const n = Number(raw);
    return Number.isFinite(n) && n >= min && n <= max ? null : { range: { min, max } };
  };
}

@Component({
  selector: 'br-apply-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgTemplateOutlet],
  templateUrl: './apply-page.html',
  styleUrl: './apply-page.scss',
})
export class ApplyPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly jobSeekers = inject(JobSeekerService);

  protected readonly eyebrow = APPLY_EYEBROW;
  protected readonly headlineHtml = emphasize(APPLY_HEADLINE, 'work you do.');
  protected readonly intro = APPLY_INTRO;
  protected readonly sectionAbout = APPLY_SECTION_ABOUT;
  protected readonly sectionWork = APPLY_SECTION_WORK;
  protected readonly sectionWhen = APPLY_SECTION_WHEN;
  protected readonly sectionResume = APPLY_SECTION_RESUME;
  protected readonly resumeHint = APPLY_RESUME_HINT;
  protected readonly consentLabel = APPLY_CONSENT_LABEL;
  protected readonly submitLabel = APPLY_SUBMIT_LABEL;
  protected readonly submittingLabel = APPLY_SUBMITTING_LABEL;
  protected readonly errorTitle = APPLY_ERROR_TITLE;
  protected readonly fixErrors = APPLY_FIX_ERRORS;
  protected readonly successTitle = APPLY_SUCCESS_TITLE;
  protected readonly successBody = APPLY_SUCCESS_BODY;
  protected readonly successAgain = APPLY_SUCCESS_AGAIN;

  protected readonly workStatuses = JOB_SEEKER_WORK_STATUSES;
  protected readonly roleOptions = JOB_SEEKER_ROLES;
  protected readonly certificationOptions = JOB_SEEKER_CERTIFICATIONS;
  protected readonly dayOptions = JOB_SEEKER_DAYS;
  protected readonly shiftOptions = JOB_SEEKER_SHIFTS;
  protected readonly jobTypeOptions = JOB_SEEKER_JOB_TYPES;
  protected readonly travelOptions = JOB_SEEKER_TRAVEL_MILES;
  protected readonly resumeAccept = RESUME_ALLOWED_EXTENSIONS.join(',');

  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly apiError = signal<ApiError | null>(null);
  protected readonly resume = signal<File | null>(null);
  protected readonly resumeError = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    zip: ['', [Validators.required, Validators.pattern(ZIP_PATTERN)]],
    workStatus: ['looking' as JobSeekerWorkStatus, Validators.required],
    roles: [[] as JobSeekerRole[], atLeastOne],
    roleOther: ['', Validators.maxLength(80)],
    experienceYears: ['', optionalNumber(0, 60)],
    expectedHourlyPay: ['', optionalNumber(0, 500)],
    certifications: [[] as JobSeekerCertification[]],
    certificationOther: ['', Validators.maxLength(100)],
    languages: ['', Validators.maxLength(100)],
    days: [[] as JobSeekerDay[], atLeastOne],
    shifts: [[] as JobSeekerShift[], atLeastOne],
    jobType: ['either' as JobSeekerJobType, Validators.required],
    earliestStart: [''],
    travelMiles: [''],
    hasCar: [''],
    workAuthorized: ['', Validators.required],
    consent: [false, Validators.requiredTrue],
  });

  protected isChecked(field: ListField, value: string): boolean {
    return (this.form.controls[field].value as string[]).includes(value);
  }

  protected toggle(field: ListField, value: string, checked: boolean): void {
    const control = this.form.controls[field];
    const current = control.value as string[];
    const next = checked ? [...current, value] : current.filter((v) => v !== value);
    control.setValue([...new Set(next)] as never);
    control.markAsTouched();
    if (field === 'roles') {
      this.form.controls.roleOther.updateValueAndValidity();
    }
  }

  protected otherRoleChosen(): boolean {
    return this.form.controls.roles.value.includes('other');
  }

  protected showError(name: keyof typeof this.form.controls): boolean {
    if (name === 'roleOther') {
      return (
        this.roleOtherMissing() &&
        (this.form.controls.roleOther.touched || this.submitAttempted())
      );
    }
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorFor(name: keyof typeof this.form.controls): string {
    if (name === 'roleOther' && this.roleOtherMissing()) {
      return 'Tell us what other work you can do.';
    }
    const errors = this.form.controls[name].errors;
    if (!errors) return '';
    if (errors['atLeastOne']) {
      return name === 'roles'
        ? 'Choose at least one job you can do.'
        : name === 'days'
          ? 'Choose the days you can work.'
          : 'Choose the shifts you can work.';
    }
    if (errors['requiredTrue'])
      return 'Tick the box so we can keep your details and contact you.';
    if (errors['required']) {
      return name === 'workAuthorized'
        ? 'Please answer this question.'
        : 'This field is required.';
    }
    if (errors['email']) return 'Enter an email address in the form name@example.com.';
    if (errors['pattern']) {
      return name === 'zip'
        ? 'Enter a 5-digit ZIP code.'
        : 'Enter a phone number using digits, spaces, or + ( ) - .';
    }
    if (errors['range']) {
      const { min, max } = errors['range'] as { min: number; max: number };
      return `Enter a number from ${min} to ${max}.`;
    }
    if (errors['maxlength']) return 'This answer is too long.';
    return 'Check this answer.';
  }

  protected onResume(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.resumeError.set(null);
    if (!file) {
      this.resume.set(null);
      return;
    }
    const name = file.name.toLowerCase();
    const okType = RESUME_ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
    if (!okType) {
      this.resumeError.set('Choose a PDF or Word document (.pdf, .doc, or .docx).');
    } else if (file.size > RESUME_MAX_BYTES) {
      this.resumeError.set('This file is too large. Choose a file under 4 MB.');
    } else if (file.size === 0) {
      this.resumeError.set('This file is empty.');
    }
    if (this.resumeError()) {
      input.value = '';
      this.resume.set(null);
      return;
    }
    this.resume.set(file);
  }

  protected removeResume(input: HTMLInputElement): void {
    input.value = '';
    this.resume.set(null);
    this.resumeError.set(null);
  }

  protected resumeSize(file: File): string {
    return file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;
  }

  protected onSubmit(): void {
    if (this.submitting()) return;

    this.submitAttempted.set(true);
    this.apiError.set(null);

    if (this.form.invalid || this.roleOtherMissing() || this.resumeError()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.jobSeekers
      .submit(this.toRequest(), this.resume())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.submitted.set(true);
          this.form.reset();
          this.resume.set(null);
          this.submitAttempted.set(false);
        },
        error: (error: unknown) => this.apiError.set(toApiError(error)),
      });
  }

  protected startAgain(): void {
    this.submitted.set(false);
    this.apiError.set(null);
    this.submitAttempted.set(false);
  }

  private roleOtherMissing(): boolean {
    return this.otherRoleChosen() && !this.form.controls.roleOther.value.trim();
  }

  private toRequest(): CreateJobSeekerRequest {
    const v = this.form.getRawValue();
    const optionalText = (s: string) => (s.trim() ? s.trim() : undefined);
    const optionalNum = (s: string) => (s === '' ? undefined : Number(s));
    const yesNo = (s: string) => (s === 'yes' ? true : s === 'no' ? false : undefined);

    return {
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      phone: v.phone.trim(),
      email: optionalText(v.email),
      zip: v.zip.trim(),
      workStatus: v.workStatus,
      roles: v.roles,
      roleOther: v.roles.includes('other') ? optionalText(v.roleOther) : undefined,
      experienceYears: optionalNum(v.experienceYears),
      expectedHourlyPay: optionalNum(v.expectedHourlyPay),
      certifications: v.certifications,
      certificationOther: optionalText(v.certificationOther),
      languages: optionalText(v.languages),
      days: v.days,
      shifts: v.shifts,
      jobType: v.jobType,
      earliestStart: optionalText(v.earliestStart),
      travelMiles: v.travelMiles
        ? (Number(v.travelMiles) as JobSeekerTravelMiles)
        : undefined,
      hasCar: yesNo(v.hasCar),
      workAuthorized: v.workAuthorized === 'yes',
      consent: v.consent,
    };
  }
}
