import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Mirrors the Supabase password rule (at least 8 characters with a lowercase letter, an
 * uppercase letter and a number) so a visitor hears about it before they submit.
 */
export const passwordStrength: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '');
  if (!value) {
    return null;
  }
  const strong =
    value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value);
  return strong ? null : { passwordStrength: true };
};

export const sixDigitCode: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  if (!value) {
    return null;
  }
  return /^\d{6}$/.test(value) ? null : { code: true };
};

const phonePattern = /^[+\d().\-\s]{7,32}$/;

export const optionalPhone: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  return !value || phonePattern.test(value) ? null : { phone: true };
};

export const PASSWORD_HINT =
  'At least 8 characters, with an uppercase letter, a lowercase letter and a number.';

export function validationMessage(errors: ValidationErrors | null): string {
  if (!errors) {
    return '';
  }
  if (errors['required']) {
    return 'This field is required.';
  }
  if (errors['email']) {
    return 'Enter an email address in the form name@example.com.';
  }
  if (errors['passwordStrength']) {
    return PASSWORD_HINT;
  }
  if (errors['code']) {
    return 'Enter the 6-digit code from the email.';
  }
  if (errors['phone']) {
    return 'Enter a phone number using digits, spaces, or + ( ) - .';
  }
  if (errors['maxlength']) {
    return 'This field is too long.';
  }
  return 'Check this field.';
}
