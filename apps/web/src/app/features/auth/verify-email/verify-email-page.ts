import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { returnPage } from '../../../core/auth/auth.guards';
import { AuthService } from '../../../core/auth/auth.service';
import { sixDigitCode, validationMessage } from '../auth-validation';
import { FieldError } from '../field-error';
import { FormAlert } from '../form-alert';
import { resendCooldown } from '../resend-cooldown';

@Component({
  selector: 'br-verify-email-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FieldError, FormAlert],
  templateUrl: './verify-email-page.html',
  styleUrl: '../auth-card.scss',
})
export class VerifyEmailPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  /** Set by sign-up links such as the invitation email; otherwise My account. */
  private readonly returnUrl = returnPage(this.query.get('returnUrl'));

  protected readonly submitting = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly cooldown = resendCooldown();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: [this.query.get('email') ?? '', [Validators.required, Validators.email]],
    code: ['', [Validators.required, sixDigitCode]],
  });

  protected showError(name: 'email' | 'code'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorFor(name: 'email' | 'code'): string {
    return validationMessage(this.form.controls[name].errors);
  }

  protected async onSubmit(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    this.submitAttempted.set(true);
    this.failure.set(null);
    this.notice.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { email, code } = this.form.getRawValue();
    const result = await this.auth.verifyEmail(email, code);
    this.submitting.set(false);
    if (!result.ok) {
      this.failure.set(result.message);
      return;
    }
    if (this.returnUrl) {
      await this.router.navigateByUrl(this.returnUrl);
      return;
    }
    await this.router.navigate(['/account'], { queryParams: { welcome: 1 } });
  }

  protected async resend(): Promise<void> {
    const email = this.form.controls.email;
    email.markAsTouched();
    if (email.invalid || this.cooldown.remaining() > 0) {
      return;
    }
    this.failure.set(null);
    this.notice.set(null);
    const result = await this.auth.resendSignUpCode(email.value);
    if (!result.ok) {
      this.failure.set(result.message);
      return;
    }
    this.cooldown.start();
    this.notice.set(`We sent a new code to ${email.value.trim()}.`);
  }
}
