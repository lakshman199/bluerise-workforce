import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  Router,
  type RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { safeReturnUrl, staffGuard } from './auth.guards';
import { AuthService } from './auth.service';

describe('safeReturnUrl', () => {
  it('follows paths on this site', () => {
    expect(safeReturnUrl('/job-seekers/apply')).toBe('/job-seekers/apply');
  });

  it('refuses links to other websites and falls back to the home page', () => {
    expect(safeReturnUrl('https://evil.example')).toBe('/');
    expect(safeReturnUrl('//evil.example')).toBe('/');
    expect(safeReturnUrl('/\\evil.example')).toBe('/');
    expect(safeReturnUrl(null)).toBe('/');
  });
});

describe('staffGuard', () => {
  async function run(signedIn: boolean, staff: boolean) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            whenReady: () => Promise.resolve(),
            isSignedIn: signal(signedIn).asReadonly(),
            isStaff: signal(staff).asReadonly(),
          },
        },
      ],
    });
    const result = await TestBed.runInInjectionContext(() =>
      staffGuard(
        {} as ActivatedRouteSnapshot,
        { url: '/staff/resumes' } as RouterStateSnapshot,
      ),
    );
    const router = TestBed.inject(Router);
    return result instanceof UrlTree ? router.serializeUrl(result) : result;
  }

  it('lets staff in', async () => {
    expect(await run(true, true)).toBe(true);
  });

  it('sends signed-out visitors to log in and back', async () => {
    expect(await run(false, false)).toBe('/log-in?returnUrl=%2Fstaff%2Fresumes');
  });

  it('sends signed-in people who are not staff to the home page', async () => {
    expect(await run(true, false)).toBe('/');
  });
});
