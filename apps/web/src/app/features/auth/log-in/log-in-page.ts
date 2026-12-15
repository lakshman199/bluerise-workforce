import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { safeReturnUrl } from '../../../core/auth/auth.guards';
import { AuthService } from '../../../core/auth/auth.service';
import { validationMessage } from '../auth-validation';
import { FieldError } from '../field-error';
import { FormAlert } from '../form-alert';

@Component({
  selector: 'br-log-in-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, FieldError, FormAlert],
  templateUrl: './log-in-page.html',
  styleUrl: '../auth-card.scss',
})
export class LogInPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly returnUrl = safeReturnUrl(
    inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'),
  );

  protected readonly submitting = signal(false);
  protected readonly submitAttempted = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly failure = signal<{ code: string; message: string } | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected showError(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorFor(name: 'email' | 'password'): string {
    return validationMessage(this.form.controls[name].errors);
  }

  protected async onSubmit(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    this.submitAttempted.set(true);
    this.failure.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();
    const result = await this.auth.logIn(email, password);
    this.submitting.set(false);
    if (!result.ok) {
      this.failure.set(result);
      return;
    }
    await this.router.navigateByUrl(this.returnUrl);
  }

  /** An unverified account gets a fresh code and goes straight to the code page. */
  protected async verifyNow(): Promise<void> {
    const email = this.form.controls.email.value.trim();
    const result = await this.auth.resendSignUpCode(email);
    if (!result.ok) {
      this.failure.set(result);
      return;
    }
    await this.router.navigate(['/verify-email'], { queryParams: { email } });
  }
}
