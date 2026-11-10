import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Lets only a signed-in Provider open a page (Design Notes 1.3-T2 and 1.3-T6):
 * - no stored refresh token → P-01, even with an access token in memory: another tab may have signed out, and
 *   Back after sign-out must show no data;
 * - a valid access token → the page opens;
 * - only a refresh token (e.g. after a page reload: the access token lived in memory) → refresh, then open;
 * - the refresh token is rejected → P-01 with the "session expired" message and the URL being opened as the way
 *   back (Design Note 1.3-T4); no token at all → plain P-01.
 * Pages that work without a session (P-01, sign-up from 1.2-T5) must not use this guard.
 */
export const authGuard: CanMatchFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.hasRefreshToken()) {
    return auth.signInUrlTree();
  }

  if (auth.getValidAccessToken() !== null) {
    return true;
  }

  // The URL being opened: the guard runs before the navigation ends, so `router.url` is still the old page.
  const opening = router.getCurrentNavigation()?.extractedUrl;
  const screen = opening ? router.serializeUrl(opening) : null;

  try {
    if (await auth.refresh()) {
      return true;
    }

    // `false` also means "the refresh token vanished while this tab waited for the refresh lock": another tab signed
    // out. That leaves no marker, so only a rejection by the server counts as expiry (no message after sign-out).
    return auth.hasSessionEnded() ? auth.signInUrlTree(screen, 'expired') : auth.signInUrlTree();
  } catch {
    // No connection or a server error: the session may still be valid, so do not sign the user out.
    // The page opens; its requests fail with a network error, and the interceptor refreshes again later.
    return true;
  }
};
