import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService } from './auth.service';
import { SUPABASE_CLIENT } from './supabase-client';

function fakeUser(meta: Record<string, unknown> = {}, identities = [{}]) {
  return { id: 'user-1', email: 'ana@example.com', user_metadata: meta, identities };
}

function setup(overrides: Record<string, unknown> = {}) {
  const auth = {
    onAuthStateChange: vi.fn(),
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    signUp: vi.fn().mockResolvedValue({ data: { user: fakeUser() }, error: null }),
    verifyOtp: vi
      .fn()
      .mockResolvedValue({ data: { session: { user: fakeUser() } }, error: null }),
    resend: vi.fn().mockResolvedValue({ error: null }),
    signInWithPassword: vi
      .fn()
      .mockResolvedValue({ data: { session: { user: fakeUser() } }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: fakeUser() }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  };
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      { provide: SUPABASE_CLIENT, useValue: { auth } },
    ],
  });
  return { service: TestBed.inject(AuthService), auth };
}

describe('AuthService', () => {
  it('signs up with the name and account type stored as user metadata', async () => {
    const { service, auth } = setup();
    const result = await service.signUp({
      email: ' ana@example.com ',
      password: 'Secret123',
      firstName: 'Ana',
      lastName: 'Lopez',
      accountType: 'employer',
      companyName: 'Acme',
    });

    expect(result.ok).toBe(true);
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'Secret123',
      options: {
        data: {
          first_name: 'Ana',
          last_name: 'Lopez',
          account_type: 'employer',
          company_name: 'Acme',
        },
      },
    });
  });

  it('reports an existing account when Supabase returns a user with no identities', async () => {
    const { service } = setup({
      signUp: vi
        .fn()
        .mockResolvedValue({ data: { user: fakeUser({}, []) }, error: null }),
    });
    const result = await service.signUp({
      email: 'ana@example.com',
      password: 'Secret123',
      firstName: 'Ana',
      lastName: 'Lopez',
      accountType: 'job_seeker',
      companyName: '',
    });

    expect(result).toEqual(
      expect.objectContaining({ ok: false, code: 'user_already_exists' }),
    );
  });

  it('verifies the email with the 6-digit code and signs the person in', async () => {
    const { service, auth } = setup();
    const result = await service.verifyEmail('ana@example.com', '123456');

    expect(result.ok).toBe(true);
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      token: '123456',
      type: 'email',
    });
    expect(service.isSignedIn()).toBe(true);
  });

  it('turns a wrong password into a plain message', async () => {
    const { service } = setup({
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { session: null },
        error: { code: 'invalid_credentials', message: 'Invalid login credentials' },
      }),
    });
    const result = await service.logIn('ana@example.com', 'nope');

    expect(result).toEqual({
      ok: false,
      code: 'invalid_credentials',
      message: 'The email or password is incorrect.',
    });
    expect(service.isSignedIn()).toBe(false);
  });

  it('resets a password with the recovery code, then saves the new one', async () => {
    const { service, auth } = setup();
    const result = await service.resetPassword('ana@example.com', '654321', 'NewSecret1');

    expect(result.ok).toBe(true);
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      token: '654321',
      type: 'recovery',
    });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'NewSecret1' });
  });

  it('does not change the password when the recovery code is wrong', async () => {
    const { service, auth } = setup({
      verifyOtp: vi.fn().mockResolvedValue({
        data: { session: null },
        error: { code: 'otp_expired', message: 'Token has expired or is invalid' },
      }),
    });
    const result = await service.resetPassword('ana@example.com', '000000', 'NewSecret1');

    expect(result.ok).toBe(false);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('reads the profile from the signed-in user', async () => {
    const { service } = setup();
    await service.logIn('ana@example.com', 'Secret123');

    expect(service.profile()).toEqual(
      expect.objectContaining({ email: 'ana@example.com', accountType: 'job_seeker' }),
    );
  });

  it('logs out and forgets the session', async () => {
    const { service, auth } = setup();
    await service.logIn('ana@example.com', 'Secret123');
    await service.logOut();

    expect(auth.signOut).toHaveBeenCalled();
    expect(service.isSignedIn()).toBe(false);
  });
});
