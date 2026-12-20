import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, startWith } from 'rxjs';

import { ACCOUNT_TYPE_LABELS } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import {
  DEFAULT_PHONE_COUNTRY,
  PHONE_COUNTRIES,
} from '../../../core/phone/phone-countries';
import { formatPhone, formatPhoneInput } from '../../../core/phone/phone-format';
import { optionalPhone, validationMessage } from '../auth-validation';
import { FieldError } from '../field-error';
import { EmployerLinkCard } from './employer-link-card';
import { FormAlert } from '../form-alert';

@Component({
  selector: 'br-account-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FieldError, FormAlert, EmployerLinkCard],
  templateUrl: './account-page.html',
  styleUrl: '../auth-card.scss',
})
export class AccountPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly profile = this.auth.profile;
  protected readonly typeLabels = ACCOUNT_TYPE_LABELS;
  protected readonly saving = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly notice = signal<string | null>(
    this.query.has('welcome')
      ? 'Your email is verified. Welcome to BlueRise!'
      : this.query.has('passwordReset')
        ? 'Your password has been changed.'
        : null,
  );

  protected readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    companyName: ['', Validators.maxLength(120)],
    phoneCountry: [DEFAULT_PHONE_COUNTRY],
    phone: ['', [Validators.maxLength(32), optionalPhone]],
  });

  protected readonly phoneCountries = PHONE_COUNTRIES;
  /** The chosen country, shown as "🇺🇸 +1" on the closed dropdown. */
  protected readonly phoneCountry = toSignal(
    this.form.controls.phoneCountry.valueChanges.pipe(
      startWith(this.form.controls.phoneCountry.value),
      map((code) => PHONE_COUNTRIES.find((c) => c.code === code) ?? PHONE_COUNTRIES[0]),
    ),
    { requireSync: true },
  );

  constructor() {
    // Fill the form once the profile is known; later edits stay the visitor's own.
    let filled = false;
    effect(() => {
      const profile = this.profile();
      if (profile && !filled) {
        filled = true;
        this.form.setValue({
          firstName: profile.firstName,
          lastName: profile.lastName,
          companyName: profile.companyName,
          phoneCountry: profile.phoneCountry,
          phone: formatPhone(profile.phone),
        });
      }
    });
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
    if (this.saving()) {
      return;
    }
    this.submitAttempted.set(true);
    this.failure.set(null);
    this.notice.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const result = await this.auth.updateProfile(this.form.getRawValue());
    this.saving.set(false);
    if (!result.ok) {
      this.failure.set(result.message);
      return;
    }
    this.form.markAsPristine();
    this.notice.set('Your details are saved.');
  }

  protected async logOut(): Promise<void> {
    await this.auth.logOut();
    await this.router.navigateByUrl('/');
  }
}
