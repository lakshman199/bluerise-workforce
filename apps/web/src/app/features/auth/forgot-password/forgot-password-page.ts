import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import {
  PASSWORD_HINT,
  passwordStrength,
  sixDigitCode,
  validationMessage,
} from '../auth-validation';
import { FieldError } from '../field-error';
import { FormAlert } from '../form-alert';
import { resendCooldown } from '../resend-cooldown';

type Step = 'email' | 'reset';

@Component({
  selector: 'br-forgot-password-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FieldError, FormAlert],
  templateUrl: './forgot-password-page.html',
  styleUrl: '../auth-card.scss',
})
export class ForgotPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly step = signal<Step>('email');
  protected readonly submitting = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly cooldown = resendCooldown();

  protected readonly emailForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly resetForm = this.fb.group({
    code: ['', [Validators.required, sixDigitCode]],
    password: ['', [Validators.required, passwordStrength]],
  });

  protected showError(control: { invalid: boolean; touched: boolean }): boolean {
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected message(control: {
    errors: Parameters<typeof validationMessage>[0];
  }): string {
    return validationMessage(control.errors);
  }

  protected async sendCode(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    this.submitAttempted.set(true);
    this.failure.set(null);
    this.notice.set(null);
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const result = await this.auth.requestPasswordReset(
      this.emailForm.controls.email.value,
    );
    this.submitting.set(false);
    if (!result.ok) {
      this.failure.set(result.message);
      return;
    }
    this.cooldown.start();
    this.submitAttempted.set(false);
    this.step.set('reset');
    this.notice.set(
      `If an account exists for ${this.emailForm.controls.email.value.trim()}, we sent it a 6-digit code.`,
    );
  }

  protected async resetPassword(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    this.submitAttempted.set(true);
    this.failure.set(null);
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { code, password } = this.resetForm.getRawValue();
    const result = await this.auth.resetPassword(
      this.emailForm.controls.email.value,
      code,
      password,
    );
    this.submitting.set(false);
    if (!result.ok) {
      this.failure.set(result.message);
      return;
    }
    await this.router.navigate(['/account'], { queryParams: { passwordReset: 1 } });
  }

  protected async resend(): Promise<void> {
    if (this.cooldown.remaining() > 0) {
      return;
    }
    this.notice.set(null);
    this.failure.set(null);
    const result = await this.auth.requestPasswordReset(
      this.emailForm.controls.email.value,
    );
    if (!result.ok) {
      this.failure.set(result.message);
      return;
    }
    this.cooldown.start();
    this.notice.set('We sent a new code.');
  }

  protected useAnotherEmail(): void {
    this.step.set('email');
    this.resetForm.reset();
    this.failure.set(null);
    this.notice.set(null);
    this.submitAttempted.set(false);
  }
}
