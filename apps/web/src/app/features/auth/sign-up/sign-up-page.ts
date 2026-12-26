import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { returnPage } from '../../../core/auth/auth.guards';
import type { AccountType } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { PASSWORD_HINT, passwordStrength, validationMessage } from '../auth-validation';
import { FieldError } from '../field-error';
import { FormAlert } from '../form-alert';

@Component({
  selector: 'br-sign-up-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FieldError, FormAlert],
  templateUrl: './sign-up-page.html',
  styleUrl: '../auth-card.scss',
})
export class SignUpPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  /**
   * Links such as the "your BlueRise profile is ready" email fill in the email and account
   * type, and say where to go once the email is verified (same-site paths only).
   */
  private readonly returnUrl = returnPage(this.query.get('returnUrl'));
  /** Keeps the email and return page when the person follows "Log in" instead. */
  protected readonly logInParams = {
    ...(this.query.get('email') ? { email: this.query.get('email') } : {}),
    ...(this.returnUrl ? { returnUrl: this.returnUrl } : {}),
  };

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly submitting = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly failure = signal<{ code: string; message: string } | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    accountType: [
      (this.query.get('type') === 'employer' ? 'employer' : 'job_seeker') as AccountType,
      Validators.required,
    ],
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    companyName: ['', [Validators.maxLength(120)]],
    email: [
      (this.query.get('email') ?? '').trim().slice(0, 254),
      [Validators.required, Validators.email, Validators.maxLength(254)],
    ],
    password: ['', [Validators.required, passwordStrength]],
  });

  protected get isEmployer(): boolean {
    return this.form.controls.accountType.value === 'employer';
  }

  protected showError(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorFor(name: keyof typeof this.form.controls): string {
    return validationMessage(this.form.controls[name].errors);
  }

  protected companyMissing(): boolean {
    return (
      this.isEmployer &&
      !this.form.controls.companyName.value.trim() &&
      (this.form.controls.companyName.touched || this.submitAttempted())
    );
  }

  protected async onSubmit(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    this.submitAttempted.set(true);
    this.failure.set(null);
    if (
      this.form.invalid ||
      (this.isEmployer && !this.form.controls.companyName.value.trim())
    ) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const value = this.form.getRawValue();
    const result = await this.auth.signUp(value);
    this.submitting.set(false);

    if (!result.ok) {
      this.failure.set(result);
      return;
    }
    await this.router.navigate(['/verify-email'], {
      queryParams: {
        email: value.email.trim(),
        ...(this.returnUrl ? { returnUrl: this.returnUrl } : {}),
      },
    });
  }
}
