import { Injectable, computed, inject, signal } from '@angular/core';
import type { Session, User } from '@supabase/supabase-js';

import { AUTH_OK, toAuthFailure } from './auth-errors';
import type {
  AccountProfile,
  AccountType,
  AuthResult,
  ProfileUpdate,
  SignUpInput,
} from './auth.models';
import { DEFAULT_PHONE_COUNTRY } from '../phone/phone-countries';
import { SUPABASE_CLIENT } from './supabase-client';

/**
 * Sign-up, login, email verification and password reset, all on Supabase Auth.
 *
 * Every email step uses a 6-digit code (the Supabase email templates print `{{ .Token }}`),
 * so the visitor never leaves the site to click a link.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly client = inject(SUPABASE_CLIENT);

  private readonly sessionState = signal<Session | null>(null);
  private readonly readyState = signal(false);

  readonly session = this.sessionState.asReadonly();
  /** True once the stored session (if any) has been read, so guards can decide. */
  readonly ready = this.readyState.asReadonly();
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly isSignedIn = computed(() => this.user() !== null);
  readonly profile = computed(() => profileFrom(this.user()));
  /**
   * BlueRise admins (Supabase `app_metadata.role` is 'admin'). Only shows or hides admin
   * links; the API checks the role again on every admin request.
   */
  readonly isAdmin = computed(() => this.user()?.app_metadata?.['role'] === 'admin');

  /**
   * Employer accounts (chosen at sign-up). Only shows or hides employer pages; the API
   * limits every employer request to the company of the logged-in person.
   */
  readonly isEmployer = computed(() => this.profile()?.accountType === 'employer');

  private readonly initialised: Promise<void>;

  constructor() {
    this.client.auth.onAuthStateChange((_event, session) => {
      this.sessionState.set(session);
    });
    this.initialised = this.client.auth
      .getSession()
      .then(({ data }) => this.sessionState.set(data.session))
      .catch(() => this.sessionState.set(null))
      .finally(() => this.readyState.set(true));
  }

  whenReady(): Promise<void> {
    return this.initialised;
  }

  /**
   * The current login token for our own API, refreshed by Supabase first if it has
   * expired. Null when nobody is logged in.
   */
  async accessToken(): Promise<string | null> {
    const { data } = await this.client.auth.getSession();
    return data.session?.access_token ?? null;
  }

  async signUp(input: SignUpInput): Promise<AuthResult> {
    const { data, error } = await this.client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          first_name: input.firstName.trim(),
          last_name: input.lastName.trim(),
          account_type: input.accountType,
          company_name: input.accountType === 'employer' ? input.companyName.trim() : '',
        },
      },
    });
    if (error) {
      return toAuthFailure(error);
    }
    // With email confirmation on, Supabase answers a sign-up for an existing address with a
    // user that has no identities instead of an error, so it does not reveal who is
    // registered. We tell the visitor plainly so they can log in.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return toAuthFailure({ code: 'user_already_exists' });
    }
    return AUTH_OK;
  }

  async verifyEmail(email: string, code: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    if (error) {
      return toAuthFailure(error);
    }
    this.sessionState.set(data.session);
    return AUTH_OK;
  }

  async resendSignUpCode(email: string): Promise<AuthResult> {
    const { error } = await this.client.auth.resend({
      type: 'signup',
      email: email.trim(),
    });
    return error ? toAuthFailure(error) : AUTH_OK;
  }

  async logIn(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await this.client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return toAuthFailure(error);
    }
    this.sessionState.set(data.session);
    return AUTH_OK;
  }

  /** Sends a reset code. Supabase answers the same way for unknown addresses. */
  async requestPasswordReset(email: string): Promise<AuthResult> {
    const { error } = await this.client.auth.resetPasswordForEmail(email.trim());
    return error ? toAuthFailure(error) : AUTH_OK;
  }

  async resetPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<AuthResult> {
    const verified = await this.client.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'recovery',
    });
    if (verified.error) {
      return toAuthFailure(verified.error);
    }
    this.sessionState.set(verified.data.session);
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    return error ? toAuthFailure(error) : AUTH_OK;
  }

  async updateProfile(update: ProfileUpdate): Promise<AuthResult> {
    const { data, error } = await this.client.auth.updateUser({
      data: {
        first_name: update.firstName.trim(),
        last_name: update.lastName.trim(),
        company_name: update.companyName.trim(),
        phone_country: update.phoneCountry,
        phone: update.phone.trim(),
      },
    });
    if (error) {
      return toAuthFailure(error);
    }
    const current = this.sessionState();
    if (current && data.user) {
      this.sessionState.set({ ...current, user: data.user });
    }
    return AUTH_OK;
  }

  async logOut(): Promise<void> {
    await this.client.auth.signOut();
    this.sessionState.set(null);
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function profileFrom(user: User | null): AccountProfile | null {
  if (!user) {
    return null;
  }
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const accountType: AccountType =
    meta['account_type'] === 'employer' ? 'employer' : 'job_seeker';
  return {
    email: user.email ?? '',
    firstName: text(meta['first_name']),
    lastName: text(meta['last_name']),
    accountType,
    companyName: text(meta['company_name']),
    phoneCountry: text(meta['phone_country']) || DEFAULT_PHONE_COUNTRY,
    phone: text(meta['phone']),
  };
}
