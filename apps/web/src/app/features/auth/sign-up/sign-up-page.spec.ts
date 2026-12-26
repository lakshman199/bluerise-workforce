import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { SignUpPage } from './sign-up-page';

function setup(signUpResult: unknown = { ok: true }, query: Record<string, string> = {}) {
  const auth = { signUp: vi.fn().mockResolvedValue(signUpResult) };
  TestBed.configureTestingModule({
    imports: [SignUpPage],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      { provide: AuthService, useValue: auth },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
      },
    ],
  });
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(SignUpPage);
  fixture.detectChanges();
  return { fixture, root: fixture.nativeElement as HTMLElement, auth, navigate };
}

function type(root: HTMLElement, id: string, value: string) {
  const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function fillJobSeeker(root: HTMLElement) {
  type(root, 'signup-first-name', 'Ana');
  type(root, 'signup-last-name', 'Lopez');
  type(root, 'signup-email', 'ana@example.com');
  type(root, 'signup-password', 'Secret123');
}

async function submit(fixture: ReturnType<typeof setup>['fixture']) {
  (fixture.nativeElement as HTMLElement)
    .querySelector('form')!
    .dispatchEvent(new Event('submit'));
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('SignUpPage', () => {
  it('fills in the email from an invitation link and returns to the resume builder', async () => {
    const { fixture, root, navigate } = setup(
      { ok: true },
      {
        email: 'maria@example.com',
        type: 'job_seeker',
        returnUrl: '/job-seekers/resume-builder',
      },
    );
    expect(root.querySelector<HTMLInputElement>('#signup-email')!.value).toBe(
      'maria@example.com',
    );
    expect(root.querySelector('a[href^="/log-in"]')?.getAttribute('href')).toBe(
      '/log-in?email=maria@example.com&returnUrl=%2Fjob-seekers%2Fresume-builder',
    );
    type(root, 'signup-first-name', 'Maria');
    type(root, 'signup-last-name', 'Lopez');
    type(root, 'signup-password', 'Secret123');
    await submit(fixture);

    expect(navigate).toHaveBeenCalledWith(['/verify-email'], {
      queryParams: {
        email: 'maria@example.com',
        returnUrl: '/job-seekers/resume-builder',
      },
    });
  });

  it('ignores a return page on another website', async () => {
    const { fixture, root, navigate } = setup(
      { ok: true },
      { returnUrl: '//evil.example' },
    );
    fillJobSeeker(root);
    await submit(fixture);
    expect(navigate).toHaveBeenCalledWith(['/verify-email'], {
      queryParams: { email: 'ana@example.com' },
    });
  });

  it('rejects a weak password before contacting Supabase', async () => {
    const { fixture, root, auth } = setup();
    fillJobSeeker(root);
    type(root, 'signup-password', 'password');
    await submit(fixture);

    expect(auth.signUp).not.toHaveBeenCalled();
    expect(root.querySelector('#signup-password-error')?.textContent).toContain(
      'uppercase',
    );
  });

  it('asks employers for a company name', async () => {
    const { fixture, root, auth } = setup();
    root.querySelector<HTMLInputElement>('input[value="employer"]')!.click();
    fixture.detectChanges();
    fillJobSeeker(root);
    await submit(fixture);

    expect(auth.signUp).not.toHaveBeenCalled();
    expect(root.querySelector('#signup-company-error')).not.toBeNull();
  });

  it('creates the account and goes to the code page', async () => {
    const { fixture, root, auth, navigate } = setup();
    fillJobSeeker(root);
    await submit(fixture);

    expect(auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ana@example.com', accountType: 'job_seeker' }),
    );
    expect(navigate).toHaveBeenCalledWith(['/verify-email'], {
      queryParams: { email: 'ana@example.com' },
    });
  });

  it('points an existing user to the login page', async () => {
    const { fixture, root } = setup({
      ok: false,
      code: 'user_already_exists',
      message: 'An account with this email already exists. Log in instead.',
    });
    fillJobSeeker(root);
    await submit(fixture);

    expect(root.textContent).toContain('already exists');
    expect(root.querySelector('a[href="/log-in"]')).not.toBeNull();
  });
});
