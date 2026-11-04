import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Lets only a signed-in Provider open a page (Design Note 1.3-T2):
 * - a valid access token → the page opens;
 * - only a refresh token (e.g. after a page reload: the access token lived in memory) → refresh, then open;
 * - no tokens, or the refresh token is rejected → P-01.
 * Pages that work without a session (P-01, sign-up from 1.2-T5) must not use this guard.
 */
export const authGuard: CanMatchFn = async () => {
  const auth = inject(AuthService);

  if (auth.getValidAccessToken() !== null) {
    return true;
  }

  if (!auth.hasRefreshToken()) {
    return auth.signInUrlTree();
  }

  try {
    return (await auth.refresh()) ? true : auth.signInUrlTree();
  } catch {
    // No connection or a server error: the session may still be valid, so do not sign the user out.
    // The page opens; its requests fail with a network error, and the interceptor refreshes again later.
    return true;
  }
};
