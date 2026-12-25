import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import { AuthService } from './auth.service';

/** Pages for signed-in people only; everyone else goes to the login page and back. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.isSignedIn()
    ? true
    : router.createUrlTree(['/log-in'], { queryParams: { returnUrl: state.url } });
};

/** Admin pages: signed-out visitors log in first; everyone who is not an admin goes home. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (!auth.isSignedIn()) {
    return router.createUrlTree(['/log-in'], { queryParams: { returnUrl: state.url } });
  }
  return auth.isAdmin() ? true : router.createUrlTree(['/']);
};

/** Employer pages: signed-out visitors log in first; other accounts go to My account. */
export const employerGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (!auth.isSignedIn()) {
    return router.createUrlTree(['/log-in'], { queryParams: { returnUrl: state.url } });
  }
  return auth.isEmployer() ? true : router.createUrlTree(['/account']);
};

/** Sign-up and login pages make no sense once signed in, so they go to the home page. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.isSignedIn() ? router.createUrlTree(['/']) : true;
};

/**
 * Where to go after login. A members-only page that sent the visitor to log in passes its
 * path as `returnUrl`; otherwise the home page. Only same-site paths are followed, so a
 * crafted `returnUrl` cannot send a visitor to another website.
 */
export function safeReturnUrl(value: string | null | undefined): string {
  if (
    value &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\')
  ) {
    return value;
  }
  return '/';
}

/**
 * A same-site page to return to after sign-up, or null when none was given or it was not
 * safe to follow (then the usual next page is used).
 */
export function returnPage(value: string | null | undefined): string | null {
  const safe = safeReturnUrl(value);
  return safe === '/' ? null : safe;
}
