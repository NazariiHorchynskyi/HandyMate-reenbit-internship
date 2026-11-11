import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Where a signed-in user is sent from the signed-out pages. */
export const SIGNED_IN_HOME_PATH = '/';

/**
 * Keeps the signed-out pages (sign-in, sign-up) for signed-out users:
 * with a stored refresh token the user goes to `/`, where `authGuard` checks the session. No request here, so P-01
 * opens at once when signed out.
 *
 * It cannot loop: when the stored token is rejected, `AuthService.refresh()` clears it before `authGuard` sends the
 * user back to P-01, and sign-out and the other-tab sign-out also clear it before opening P-01.
 */
export const guestGuard: CanMatchFn = () =>
  inject(AuthService).hasRefreshToken() ? inject(Router).parseUrl(SIGNED_IN_HOME_PATH) : true;
