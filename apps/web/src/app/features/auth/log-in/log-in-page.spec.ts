import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { LogInPage } from './log-in-page';

async function setup(returnUrl?: string) {
  const auth = { logIn: vi.fn().mockResolvedValue({ ok: true }) };
  TestBed.configureTestingModule({
    imports: [LogInPage],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      { provide: AuthService, useValue: auth },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) },
        },
      },
    ],
  });
  const navigateByUrl = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(LogInPage);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;

  const logIn = async () => {
    for (const [id, value] of [
      ['login-email', 'ana@example.com'],
      ['login-password', 'Secret123'],
    ]) {
      const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  return { root, auth, navigateByUrl, logIn };
}

describe('LogInPage', () => {
  it('has a plain "Log in" heading with no welcome line', async () => {
    const { root } = await setup();
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Log in');
    expect(root.querySelector('.auth__header p')).toBeNull();
    expect(root.textContent).not.toContain('Welcome back');
  });

  it('goes to the home page after logging in', async () => {
    const { auth, navigateByUrl, logIn } = await setup();
    await logIn();
    expect(auth.logIn).toHaveBeenCalledWith('ana@example.com', 'Secret123');
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('goes back to the members-only page that asked for the login', async () => {
    const { navigateByUrl, logIn } = await setup('/account');
    await logIn();
    expect(navigateByUrl).toHaveBeenCalledWith('/account');
  });
});
