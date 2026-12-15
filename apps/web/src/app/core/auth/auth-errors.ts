import type { AuthResult } from './auth.models';

interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'The email or password is incorrect.',
  email_not_confirmed: 'Verify your email before you log in. We can send you a new code.',
  otp_expired:
    'That code is wrong or has expired. Check the latest email or ask for a new code.',
  user_already_exists: 'An account with this email already exists. Log in instead.',
  email_exists: 'An account with this email already exists. Log in instead.',
  weak_password:
    'Choose a stronger password: at least 8 characters with an uppercase letter, a lowercase letter and a number.',
  same_password: 'Choose a password that is different from your current one.',
  over_email_send_rate_limit:
    'Too many emails were sent. Wait a few minutes and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  signup_disabled: 'New sign-ups are paused right now. Please try again later.',
};

/**
 * Turns a Supabase Auth error into a sentence a visitor can act on. Supabase's own messages
 * are written for developers and can leak detail we do not want to show.
 */
export function toAuthFailure(error: AuthErrorLike | null | undefined): AuthResult {
  const code = error?.code ?? 'unknown';
  if (MESSAGES[code]) {
    return { ok: false, code, message: MESSAGES[code] };
  }
  if (error?.status === 0 || /fetch|network/i.test(error?.message ?? '')) {
    return {
      ok: false,
      code: 'network',
      message:
        'We could not reach the sign-in service. Check your connection and try again.',
    };
  }
  return { ok: false, code, message: 'Something went wrong. Please try again.' };
}

export const AUTH_OK: AuthResult = { ok: true };
