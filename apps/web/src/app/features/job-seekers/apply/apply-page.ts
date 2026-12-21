import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  computed,
  signal,
} from '@angular/core';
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
  JOB_SEEKER_JOB_TYPES,
  JOB_SEEKER_PREFIXES,
  type JobSeekerPrefix,
  validPostalCode,
  JOB_SEEKER_ROLES,
  JOB_SEEKER_TRAVEL_MILES,
  JOB_SEEKER_WORK_STATUSES,
  type JobSeekerJobType,
  type JobSeekerRole,
  type JobSeekerTravelMiles,
  type JobSeekerWorkStatus,
  RESUME_ALLOWED_EXTENSIONS,
  RESUME_MAX_BYTES,
} from '@bluerise/shared-types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  PHONE_COUNTRIES,
  type PhoneCountry,
  DEFAULT_PHONE_COUNTRY,
  dialCode,
} from '../../../core/phone/phone-countries';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { candidatePhone } from './candidate-phone';
import { AddressSuggestions, type AddressSuggestion } from './address-suggestions';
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
  APPLY_SECTION_WORK,
  APPLY_SUBMITTING_LABEL,
  APPLY_SUBMIT_LABEL,
  APPLY_SUCCESS_AGAIN,
  APPLY_SUCCESS_BODY,
  APPLY_SUCCESS_TITLE,
} from './apply-content';
import { parseResumeWork } from './resume-work-prefill';
import { parseResumeContacts, type TalentPoolResumePrefill } from './resume-prefill';
import { ResumeTextExtractor } from './resume-text-extractor.service';
import { ROLE_CATEGORIES, roleLabel } from './role-categories';

function requiredText(max: number) {
  return [Validators.required, Validators.pattern(/\S/), Validators.maxLength(max)];
}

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
  providers: [AddressSuggestions],
  templateUrl: './apply-page.html',
  styleUrl: './apply-page.scss',
})
export class ApplyPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly extractor = inject(ResumeTextExtractor);
  private readonly jobSeekers = inject(JobSeekerService);

  protected readonly prefixes = JOB_SEEKER_PREFIXES;
  protected readonly countries = PHONE_COUNTRIES;
  protected readonly countryQuery = signal<string | null>(null);
  protected readonly activeCountry = signal(-1);
  protected readonly countryOptions = computed(() => {
    const query = this.countryQuery()?.trim().toLowerCase();
    if (!query) return this.countries;
    const rank = ({ name, code }: PhoneCountry) => {
      if (code.toLowerCase() === query || name.toLowerCase() === query) return 0;
      return name.toLowerCase().startsWith(query) ? 1 : 2;
    };
    return this.countries
      .filter(
        ({ name, code, dial }) =>
          name.toLowerCase().includes(query) ||
          code.toLowerCase() === query ||
          dial.startsWith(query),
      )
      .sort((a, b) => rank(a) - rank(b));
  });

  protected searchCountries(query: string | null): void {
    this.countryQuery.set(query);
    this.activeCountry.set(-1);
  }

  protected selectCountry(item: PhoneCountry): void {
    this.country.setValue(item.name);
    this.country.markAsDirty();
    this.searchCountries(null);
  }

  protected countryKey(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const index = this.activeCountry();
    const options = this.countryOptions();
    if (event.key === 'Escape') {
      this.searchCountries(null);
      return;
    }
    if (event.key === 'Enter' && this.countryQuery() !== null) {
      event.preventDefault();
      const item =
        options[index] ??
        options.find(
          (c) => c.name.toLowerCase() === this.country.value.trim().toLowerCase(),
        ) ??
        (options.length === 1 ? options[0] : undefined);
      if (item) this.selectCountry(item);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (this.countryQuery() === null) this.searchCountries('');
    if (!options.length) return;
    const next =
      event.key === 'ArrowDown'
        ? (index + 1) % options.length
        : index <= 0
          ? options.length - 1
          : index - 1;
    this.activeCountry.set(next);
    document
      .getElementById('country-option-' + options[next].code)
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  protected readonly addresses = inject(AddressSuggestions);
  protected readonly region =
    this.formBuilder.nonNullable.control<string>(DEFAULT_PHONE_COUNTRY);
  private readonly country = this.formBuilder.nonNullable.control('', [
    ...requiredText(100),
    (control: AbstractControl) =>
      !control.value ||
      this.countries.some(
        (item) => item.name.toLowerCase() === String(control.value).trim().toLowerCase(),
      )
        ? null
        : { country: true },
  ]);

  constructor() {
    const { phone, postalCode } = this.form.controls;
    this.region.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => phone.updateValueAndValidity());
    this.country.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => postalCode.updateValueAndValidity());
    inject(DestroyRef).onDestroy(() => {
      this.reading?.abort();
      this.addresses.clear();
    });
  }

  protected readonly eyebrow = APPLY_EYEBROW;
  protected readonly headlineHtml = emphasize(APPLY_HEADLINE, 'work you do.');
  protected readonly intro = APPLY_INTRO;
  protected readonly sectionAbout = APPLY_SECTION_ABOUT;
  protected readonly sectionWork = APPLY_SECTION_WORK;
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
  protected readonly jobTypeOptions = JOB_SEEKER_JOB_TYPES;
  protected readonly travelOptions = JOB_SEEKER_TRAVEL_MILES;
  protected readonly resumeAccept = RESUME_ALLOWED_EXTENSIONS.join(',');

  protected readonly roleCategories = ROLE_CATEGORIES;
  protected readonly roleLabel = roleLabel;
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly apiError = signal<ApiError | null>(null);
  protected readonly draggingResume = signal(false);
  protected readonly resume = signal<File | null>(null);
  protected readonly resumeError = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    titlePrefix: ['' as JobSeekerPrefix | ''],
    firstName: ['', requiredText(80)],
    middleName: ['', Validators.maxLength(80)],
    lastName: ['', requiredText(80)],
    preferredName: ['', Validators.maxLength(80)],
    phoneRegion: this.region,
    phone: [
      '',
      [
        Validators.required,
        (control: AbstractControl) =>
          !control.value || candidatePhone(control.value as string, this.region.value)
            ? null
            : { phone: true },
      ],
    ],
    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.pattern(/^[^@\s]+@[^@\s]+\.[a-z]{2,63}$/i),
        Validators.maxLength(254),
      ],
    ],
    addressLine1: ['', requiredText(160)],
    addressLine2: ['', Validators.maxLength(160)],
    city: ['', requiredText(100)],
    stateProvince: ['', requiredText(100)],
    postalCode: [
      '',
      [
        Validators.required,
        (control: AbstractControl) =>
          !control.value ||
          validPostalCode((control.value as string).trim(), this.country.value)
            ? null
            : { postal: true },
      ],
    ],
    country: this.country,
    workStatus: ['looking' as JobSeekerWorkStatus, Validators.required],
    roles: [[] as JobSeekerRole[], atLeastOne],
    roleOther: ['', Validators.maxLength(80)],
    experienceYears: ['', optionalNumber(0, 60)],
    languages: ['', Validators.maxLength(100)],
    expectedHourlyPay: ['', optionalNumber(0, 500)],
    earliestStart: [''],
    hasCar: [''],
    jobType: ['either' as JobSeekerJobType, Validators.required],
    travelMiles: [''],
    workAuthorized: ['', Validators.required],
    consent: [false, Validators.requiredTrue],
  });

  protected chooseAddress(address: AddressSuggestion): void {
    this.addresses.clear();
    this.form.patchValue(address);
    for (const key of Object.keys(address) as (keyof AddressSuggestion)[])
      this.form.controls[key].markAsDirty();
  }

  protected addressKey(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const { items, active } = this.addresses;
    if (event.key === 'Escape') {
      this.addresses.clear();
      return;
    }
    if (!items().length) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (active() < 0) return;
      this.chooseAddress(items()[active()]);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      active.set(
        event.key === 'ArrowDown'
          ? (active() + 1) % items().length
          : active() <= 0
            ? items().length - 1
            : active() - 1,
      );
    }
  }

  protected addRole(select: HTMLSelectElement): void {
    const roles = this.form.controls.roles;
    const role = JOB_SEEKER_ROLES.find((option) => option.value === select.value)?.value;
    if (role && !roles.value.includes(role)) {
      roles.markAsDirty();
      roles.setValue([...roles.value, role]);
      roles.markAsTouched();
    }
    select.value = '';
  }

  protected removeRole(role: JobSeekerRole): void {
    const roles = this.form.controls.roles;
    roles.markAsDirty();
    roles.setValue(roles.value.filter((value) => value !== role));
    if (role === 'other') this.form.controls.roleOther.reset();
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
    if (errors['atLeastOne']) return 'Choose at least one job you can do.';
    if (errors['requiredTrue'])
      return 'Tick the box so we can keep your details and contact you.';
    if (errors['required']) {
      return name === 'workAuthorized'
        ? 'Please answer this question.'
        : 'This field is required.';
    }
    if (name === 'email') return 'Enter a valid email address, like name@example.com.';
    if (errors['phone'])
      return 'Enter a valid phone number for the selected calling code.';
    if (errors['country']) return 'Choose a country from the list.';
    if (errors['postal']) return 'Enter a valid ZIP or postal code for this country.';
    if (errors['pattern']) return 'This field is required.';
    if (errors['range']) {
      const { min, max } = errors['range'] as { min: number; max: number };
      return `Enter a number from ${min} to ${max}.`;
    }
    if (errors['maxlength']) return 'This answer is too long.';
    return 'Check this answer.';
  }

  protected readonly readingStatus = signal<
    'idle' | 'reading' | 'filled' | 'success' | 'fallback'
  >('idle');
  private reading?: AbortController;

  private resetResume(): void {
    this.reading?.abort();
    this.reading = undefined;
    this.readingStatus.set('idle');
    this.resume.set(null);
  }

  private async readResume(file: File): Promise<void> {
    const controller = new AbortController();
    this.reading = controller;
    this.readingStatus.set('reading');
    const text = await this.extractor.extract(file, controller.signal);
    if (controller.signal.aborted) return;
    if (!text) {
      this.readingStatus.set('fallback');
      return;
    }

    const contacts = parseResumeContacts(text);
    let filled = false;
    for (const field of Object.keys(contacts) as (keyof TalentPoolResumePrefill)[]) {
      const control = this.form.controls[field];
      let value = contacts[field];
      if (!value || control.dirty || control.value) continue;
      if (
        field === 'country' &&
        /^(?:U\.?S\.?A?\.?|United States of America)$/i.test(value)
      )
        value = 'United States';
      if (field === 'phone') {
        if (value.startsWith('+')) {
          const number = parsePhoneNumberFromString(value);
          if (
            !number?.country ||
            (this.region.dirty && this.region.value !== number.country)
          )
            continue;
          this.region.setValue(number.country);
          value = number.nationalNumber;
        } else if (dialCode(this.region.value) !== '+1') continue;
      }
      this.form.patchValue({ [field]: value });
      filled = true;
    }
    const work = parseResumeWork(text);
    const { roles, experienceYears, languages } = this.form.controls;
    if (work.roles.length && roles.pristine && !roles.value.length) {
      roles.setValue(work.roles);
      filled = true;
    }
    if (
      work.experienceYears !== undefined &&
      experienceYears.pristine &&
      (experienceYears.value === '' || experienceYears.value == null)
    ) {
      experienceYears.setValue(String(work.experienceYears));
      filled = true;
    }
    if (work.languages && languages.pristine && !languages.value) {
      languages.setValue(work.languages);
      filled = true;
    }
    this.readingStatus.set(filled ? 'filled' : 'success');
  }

  protected onResume(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.resumeError.set(null);
    if (!file) {
      this.resetResume();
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
      this.resetResume();
      return;
    }
    this.resetResume();
    this.resume.set(file);
    void this.readResume(file);
  }

  protected removeResume(input: HTMLInputElement): void {
    input.value = '';
    this.resetResume();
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

    this.addresses.clear();
    this.searchCountries(null);
    this.submitting.set(true);
    this.jobSeekers
      .submit(this.toRequest(), this.resume())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.submitted.set(true);
          this.form.reset();
          this.resetResume();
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
    const optionalNum = (s: string) => (s == null || s === '' ? undefined : Number(s));

    return {
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      titlePrefix: v.titlePrefix || undefined,
      middleName: optionalText(v.middleName),
      preferredName: optionalText(v.preferredName),
      phone: candidatePhone(v.phone, v.phoneRegion)!,
      email: v.email.trim(),
      addressLine1: v.addressLine1.trim(),
      addressLine2: optionalText(v.addressLine2),
      city: v.city.trim(),
      stateProvince: v.stateProvince.trim(),
      postalCode: v.postalCode.trim(),
      country: v.country.trim(),
      workStatus: v.workStatus,
      roles: v.roles,
      roleOther: v.roles.includes('other') ? optionalText(v.roleOther) : undefined,
      experienceYears: optionalNum(v.experienceYears),
      languages: optionalText(v.languages),
      expectedHourlyPay: optionalNum(v.expectedHourlyPay),
      earliestStart: optionalText(v.earliestStart),
      hasCar: v.hasCar ? v.hasCar === 'yes' : undefined,
      jobType: v.jobType,
      travelMiles: v.travelMiles
        ? (Number(v.travelMiles) as JobSeekerTravelMiles)
        : undefined,
      workAuthorized: v.workAuthorized === 'yes',
      consent: v.consent,
    };
  }
}
