import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  COMPANY_ABOUT_MAX,
  COMPANY_NAME_MAX,
  COMPANY_SIZES,
  COMPANY_TEXT_MAX,
  type CompanySize,
  type EmployerCompany,
  type EmployerMember,
  US_STATES,
} from '@bluerise/shared-types';
import { RouterLink } from '@angular/router';
import { map, startWith } from 'rxjs';

import { toApiError } from '../../core/api/api-error';
import { EmployerCompanyService } from '../../core/api/employer.service';
import { AuthService } from '../../core/auth/auth.service';
import { DEFAULT_PHONE_COUNTRY, PHONE_COUNTRIES } from '../../core/phone/phone-countries';
import { formatPhone, formatPhoneInput } from '../../core/phone/phone-format';
import { optionalPhone, validationMessage } from '../auth/auth-validation';
import { FieldError } from '../auth/field-error';
import { FormAlert } from '../auth/form-alert';

/**
 * The employer's company: its profile, the company code to give workers, and the people
 * who joined or asked to join. Everything here is the logged-in employer's own company;
 * the API decides which company that is from the login.
 */
@Component({
  selector: 'br-employer-company-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FieldError, FormAlert, RouterLink],
  templateUrl: './employer-company-page.html',
  styleUrls: ['../auth/auth-card.scss', './employer-company-page.scss'],
})
export class EmployerCompanyPage {
  private readonly api = inject(EmployerCompanyService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly company = signal<EmployerCompany | null>(null);
  protected readonly members = signal<EmployerMember[]>([]);
  protected readonly membersFailure = signal<string | null>(null);
  /** Member ID being approved or removed, so its buttons can show progress. */
  protected readonly busyMember = signal<string | null>(null);
  protected readonly copied = signal(false);

  protected readonly pending = computed(() =>
    this.members().filter((m) => m.status === 'pending'),
  );
  protected readonly active = computed(() =>
    this.members().filter((m) => m.status === 'active'),
  );

  protected readonly sizes = COMPANY_SIZES;
  protected readonly states = US_STATES;
  protected readonly phoneCountries = PHONE_COUNTRIES;
  protected readonly aboutMax = COMPANY_ABOUT_MAX;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(COMPANY_NAME_MAX)]],
    industry: ['', Validators.maxLength(COMPANY_TEXT_MAX)],
    companySize: ['' as CompanySize | ''],
    website: ['', Validators.maxLength(255)],
    phoneCountry: [DEFAULT_PHONE_COUNTRY],
    phone: ['', [Validators.maxLength(32), optionalPhone]],
    city: ['', Validators.maxLength(COMPANY_TEXT_MAX)],
    state: [''],
    about: ['', Validators.maxLength(COMPANY_ABOUT_MAX)],
  });

  /** The chosen country, shown as "🇺🇸 +1" on the closed dropdown. */
  protected readonly phoneCountry = toSignal(
    this.form.controls.phoneCountry.valueChanges.pipe(
      startWith(this.form.controls.phoneCountry.value),
      map((code) => PHONE_COUNTRIES.find((c) => c.code === code) ?? PHONE_COUNTRIES[0]),
    ),
    { requireSync: true },
  );

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const company = await this.api.company();
      this.company.set(company);
      if (company) {
        this.fill(company);
        await this.loadMembers();
      } else {
        // First visit: start from the company name given at sign-up.
        this.form.controls.companyName.setValue(this.auth.profile()?.companyName ?? '');
      }
    } catch (error) {
      this.failure.set(toApiError(error).message);
    } finally {
      this.loading.set(false);
    }
  }

  private async loadMembers(): Promise<void> {
    this.membersFailure.set(null);
    try {
      this.members.set(await this.api.members());
    } catch (error) {
      this.membersFailure.set(toApiError(error).message);
    }
  }

  private fill(company: EmployerCompany): void {
    this.form.setValue({
      companyName: company.companyName,
      industry: company.industry ?? '',
      companySize: company.companySize ?? '',
      website: company.website ?? '',
      phoneCountry: company.phoneCountry ?? DEFAULT_PHONE_COUNTRY,
      phone: formatPhone(company.phone ?? ''),
      city: company.city ?? '',
      state: company.state ?? '',
      about: company.about ?? '',
    });
    this.form.markAsPristine();
  }

  /** Keeps the phone as 201-555-0148 while typing, without moving the cursor. */
  protected formatPhoneBox(event: Event): void {
    const input = event.target as HTMLInputElement;
    const next = formatPhoneInput(input.value, input.selectionStart);
    if (next.value !== input.value) {
      this.form.controls.phone.setValue(next.value);
      input.setSelectionRange(next.caret, next.caret);
    }
  }

  protected showError(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorFor(name: keyof typeof this.form.controls): string {
    return validationMessage(this.form.controls[name].errors);
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.submitAttempted.set(true);
    this.failure.set(null);
    this.notice.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const isNew = this.company() === null;
    this.saving.set(true);
    try {
      const company = await this.api.saveCompany({
        companyName: value.companyName.trim(),
        industry: value.industry.trim() || null,
        companySize: value.companySize || null,
        website: value.website.trim() || null,
        phoneCountry: value.phone.trim() ? value.phoneCountry : null,
        phone: value.phone.trim() || null,
        city: value.city.trim() || null,
        state: value.state || null,
        about: value.about.trim() || null,
      });
      this.company.set(company);
      this.fill(company);
      this.notice.set(
        isNew
          ? 'Your company is created. Share the company code below with your workers.'
          : 'Your company profile is saved.',
      );
      if (isNew) await this.loadMembers();
    } catch (error) {
      this.failure.set(toApiError(error).message);
    } finally {
      this.saving.set(false);
    }
  }

  protected async copyCode(): Promise<void> {
    const code = this.company()?.companyCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // Clipboard blocked: the code is on screen to copy by hand.
    }
  }

  protected async approve(member: EmployerMember): Promise<void> {
    await this.changeMember(member, () => this.api.approve(member.id));
  }

  protected async removeMember(member: EmployerMember): Promise<void> {
    const question =
      member.status === 'pending'
        ? `Decline ${member.name || member.loginEmail}'s request?`
        : `Remove ${member.name || member.loginEmail} from your company?`;
    if (!confirm(question)) return;
    await this.changeMember(member, () => this.api.removeMember(member.id));
  }

  private async changeMember(member: EmployerMember, action: () => Promise<unknown>) {
    if (this.busyMember()) return;
    this.busyMember.set(member.id);
    this.membersFailure.set(null);
    try {
      await action();
      await this.loadMembers();
    } catch (error) {
      this.membersFailure.set(toApiError(error).message);
    } finally {
      this.busyMember.set(null);
    }
  }
}
