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

/** Sign-up and login pages make no sense once signed in, so they go to the account. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.isSignedIn() ? router.createUrlTree(['/account']) : true;
};

/**
 * Only same-site paths are followed after login, so a crafted `returnUrl` cannot send a
 * visitor to another website.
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
  return '/account';
}
