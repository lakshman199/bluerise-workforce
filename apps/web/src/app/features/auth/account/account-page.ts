import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ACCOUNT_TYPE_LABELS } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { optionalPhone, validationMessage } from '../auth-validation';
import { FieldError } from '../field-error';
import { FormAlert } from '../form-alert';

@Component({
  selector: 'br-account-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FieldError, FormAlert],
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
    phone: ['', [Validators.maxLength(32), optionalPhone]],
  });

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
          phone: profile.phone,
        });
      }
    });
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
