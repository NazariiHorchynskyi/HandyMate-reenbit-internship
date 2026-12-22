import {
  HttpBackend,
  HttpClient,
  HttpHandler,
  HttpRequest,
  HttpStatusCode,
} from '@angular/common/http';
import { DestroyRef, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import {
  API_BASE_URL,
  ApiProblemDetailsCode,
  AuthClient,
  AuthSessionResponse,
  PasswordResetClient,
} from '../api/generated/api-client';
import { toSafeReturnUrl } from './return-url';
import { DefaultTimeZoneNoticeService } from '../shared/time/default-time-zone-notice.service';
import { TokenStorage } from './token-storage';

export const SIGN_IN_ROUTE = 'sign-in';
export const SIGN_IN_PATH = `/${SIGN_IN_ROUTE}`;

/** The home page. Sign-in goes there when there is no other screen to return to, so `/` is not remembered. */
const HOME_PATH = '/';

/** Why the user is sent to sign-in. `expired` shows "Please sign in again. Your drafts are saved." (1.3-T4). */
export type SignInReason = 'expired';

/** Web Locks lock that lets only one tab refresh at a time. */
export const REFRESH_LOCK_NAME = 'serviceProvider.refresh';

/**
 * Treat the access token as expired this long before its `expiresAt`, so a request does not reach the server
 * with a token that expires on the way (the server allows only 30 seconds of clock difference).
 */
export const ACCESS_TOKEN_EXPIRY_MARGIN_MS = 30_000;

/**
 * How long sign-out waits for the server. After that the user is signed out on this device anyway
 * (Design Note 1.3-T6, decision 4), so the button never hangs on a bad connection.
 */
export const SIGN_OUT_TIMEOUT_MS = 5_000;

/** The browser's Web Locks API, or null where it is missing (older browsers, tests). */
export const WEB_LOCKS = new InjectionToken<LockManager | null>('WEB_LOCKS', {
  providedIn: 'root',
  factory: () => (typeof navigator !== 'undefined' && navigator.locks) || null,
});

interface AccessToken {
  readonly token: string;
  readonly expiresAtMs: number;
}

/**
 * The signed-in session: the access token in memory, the refresh token in `TokenStorage`, and the refresh call
 * (Design Note 1.3-T2). The HTTP interceptor and the route guard use it.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly storage = inject(TokenStorage);
  private readonly timeZoneNotice = inject(DefaultTimeZoneNoticeService);
  private readonly router = inject(Router);
  private readonly locks = inject(WEB_LOCKS);

  // Built on HttpBackend, not the app's HttpClient: the refresh call must not pass through the auth interceptor,
  // or a failed refresh would try to refresh itself.
  private readonly authClient = new AuthClient(
    new HttpClient(inject(HttpBackend)),
    inject(API_BASE_URL, { optional: true }) ?? undefined,
  );

  // The reset calls are anonymous and send no token, so they skip the interceptor too (Story 1.4).
  private readonly passwordResetClient = new PasswordResetClient(
    new HttpClient(inject(HttpBackend)),
    inject(API_BASE_URL, { optional: true }) ?? undefined,
  );

  // The password change (Story 1.9) needs the access token but runs inside the refresh lock, so it must not pass through
  // the auth interceptor either: a 401 there would refresh, wait for the lock this call holds, and never finish. This
  // client adds the current access token itself; `changePassword` makes sure it is valid before taking the lock.
  private readonly bearerAuthClient = new AuthClient(
    new HttpClient(bearerHandler(inject(HttpBackend), () => this.getLatestAccessToken())),
    inject(API_BASE_URL, { optional: true }) ?? undefined,
  );

  private readonly accessToken = signal<AccessToken | null>(null);

  /** The refresh in progress in this tab; every caller waits for the same one. */
  private refreshInProgress: Promise<boolean> | null = null;

  /** The sign-out in progress in this tab, so a second click sends no second request. */
  private signOutInProgress: Promise<void> | null = null;

  constructor() {
    // Another tab signed out (or its refresh was rejected) and removed the shared refresh token
    // (Design Note 1.3-T6, decision 3). The browser fires `storage` only in the other tabs.
    const onStorage = (): void => this.onStorageChanged();
    window.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', onStorage));
  }

  /** Saves the tokens from sign-up, sign-in or refresh. */
  setSession(session: AuthSessionResponse): void {
    this.accessToken.set({
      token: session.accessToken,
      expiresAtMs: Date.parse(session.accessTokenExpiresAt),
    });
    this.storage.setRefreshToken(session.refreshToken);
    // An old marker must not turn a later sign-out into "expired" (Design Note 1.3-T4, step 6).
    this.storage.clearSessionEnded();
  }

  /** The access token if it is still valid (with a 30-second margin), otherwise null. */
  getValidAccessToken(): string | null {
    const current = this.accessToken();
    return current !== null && current.expiresAtMs - ACCESS_TOKEN_EXPIRY_MARGIN_MS > Date.now()
      ? current.token
      : null;
  }

  /**
   * The newest access token without the expiry check: right after `refresh()` it is fresh by definition, even
   * when the device clock is wrong and `getValidAccessToken()` would call it expired.
   */
  getLatestAccessToken(): string | null {
    return this.accessToken()?.token ?? null;
  }

  /** True when a refresh token is stored, so a new access token can be requested. */
  hasRefreshToken(): boolean {
    return this.storage.getRefreshToken() !== null;
  }

  /**
   * True when the last session ended because the server rejected the refresh token (the "session ended" marker is
   * set) and nothing has signed in or out since. After `refresh()` resolves `false` this tells expiry from a sign-out
   * in another tab, which leaves no token and no marker (Design Note 1.3-T4).
   */
  hasSessionEnded(): boolean {
    return this.storage.isSessionEnded();
  }

  /**
   * Gets a new token pair. All callers in this tab share one request, and other tabs wait for it (Web Locks).
   * Resolves `true` with a new access token, or `false` when the server rejected the refresh token (`401`) or there
   * is no refresh token any more: the tokens are cleared. Rejects on any other error (no connection, a timeout,
   * throttling, a server error): the tokens are kept, so a later request can try again.
   */
  refresh(): Promise<boolean> {
    this.refreshInProgress ??= this.refreshInOneTabAtATime().finally(() => {
      this.refreshInProgress = null;
    });
    return this.refreshInProgress;
  }

  /**
   * Ends the session on this device (Design Note 1.3-T6): the server revokes the refresh token's sign-in, then
   * both tokens are forgotten and P-01 opens. If the server cannot be reached within `SIGN_OUT_TIMEOUT_MS`, or
   * answers with an error, the user is still signed out here. Other tabs follow through the `storage` event.
   */
  signOut(): Promise<void> {
    this.signOutInProgress ??= this.signOutAfterRefresh().finally(() => {
      this.signOutInProgress = null;
    });
    return this.signOutInProgress;
  }

  /**
   * Asks the server to email a password reset link (`POST /api/auth/forgot-password`, Story 1.4). Resolves only for a
   * registered email (also when a link was already sent in the last minute). Rejects with what the generated client
   * throws: `auth.account_not_found` for an email with no account (1.4-T5), `rate_limit.exceeded`, no connection, a
   * server error; `errorToMessage` turns it into text.
   */
  async requestPasswordReset(email: string): Promise<void> {
    await firstValueFrom(this.passwordResetClient.forgotPassword({ email }));
  }

  /**
   * Whether the reset link from the email still works (`POST /api/auth/reset-password/check`), so the page can show
   * "This link has expired. Request a new one." as soon as it opens. Resolves `false` for `auth.reset_link_invalid`
   * (a wrong, changed, expired or already used link); rejects on any other error, which says nothing about the link.
   */
  async checkResetLink(userId: string, token: string): Promise<boolean> {
    try {
      await firstValueFrom(this.passwordResetClient.checkResetLink({ userId, token }));
      return true;
    } catch (error) {
      if (problemCode(error) === ApiProblemDetailsCode.Auth_reset_link_invalid) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Sets a new password from the reset link (`POST /api/auth/reset-password`) and stores the returned session the
   * same way as sign-in: the user is signed in. Every other session ends on the server. Rejects with the problem body
   * on failure: `auth.reset_link_invalid`, or `validation.failed` with `auth.password_too_weak` on `newPassword`.
   */
  async resetPassword(userId: string, token: string, newPassword: string): Promise<void> {
    const session = await firstValueFrom(
      this.passwordResetClient.resetPassword({ userId, token, newPassword }),
    );
    this.setSession(session);
  }

  /**
   * Changes the signed-in user's password (`POST /api/auth/change-password`, Story 1.9) and stores the returned session
   * the same way as sign-in: this device stays signed in. The server revokes every refresh token of the user, the one
   * stored here too, so the new one replaces it in storage, where the other tabs of this device read it at their next
   * refresh.
   *
   * The call and `setSession` run inside the refresh lock, after this tab's refresh: no refresh in any tab can send the
   * old token while the server revokes it, or store a revoked token over the new one (the refresh that waited reads the
   * new token from storage). The access token is made valid before the lock is taken, since a refresh inside it would
   * wait for itself.
   *
   * Rejects with the problem body on failure: `validation.failed` with `auth.current_password_wrong` on
   * `currentPassword`, or `auth.password_too_weak` or `auth.password_unchanged` on `newPassword`; `rate_limit.exceeded`;
   * a `SwaggerException` without a connection. When the session has ended (`401`), opens P-01 the way the interceptor
   * does, then rejects.
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.refreshInProgress?.catch(() => false);
    if (this.getValidAccessToken() === null && !(await this.refresh())) {
      await this.redirectToSignIn();
      throw sessionEndedError();
    }

    const change = async (): Promise<void> => {
      const session = await firstValueFrom(
        this.bearerAuthClient.changePassword({ currentPassword, newPassword }),
      );
      // A 200 without a body would leave the revoked token in storage: fail loudly instead of storing nothing.
      if (!session) {
        throw new Error('The password change answered without a session.');
      }
      this.setSession(session);
    };

    try {
      await (this.locks !== null ? this.locks.request(REFRESH_LOCK_NAME, change) : change());
    } catch (error) {
      // The access token was rejected after all (the account is gone, or the clock is far off): end the session the
      // same way as a request through the interceptor, outside the lock.
      if (isRejectedByServer(error) && !(await this.refresh().catch(() => true))) {
        await this.redirectToSignIn();
      }
      throw error;
    }
  }

  /** Forgets both tokens in this tab and in storage. Does not call the server: `signOut()` does. */
  clear(): void {
    this.accessToken.set(null);
    this.storage.clear();
    this.timeZoneNotice.clear();
  }

  /**
   * Where to go to sign in: P-01, with `screen` (where to come back to) and, when the session expired, `reason` (the
   * message) as query parameters (Design Note 1.3-T4). A signed-out user who opens a page also gets the screen, with
   * no reason, so no message is shown. The screen goes through `toSafeReturnUrl` here and is omitted when it is not
   * a safe in-app path, or when it is the home page (`/`: where sign-in goes anyway). With neither the result is
   * plain `/sign-in`.
   */
  signInUrlTree(screen: string | null = null, reason: SignInReason | null = null): UrlTree {
    const returnUrl = screen === HOME_PATH ? null : toSafeReturnUrl(screen);
    const queryParams: Record<string, string> = {};
    if (reason !== null) {
      queryParams['reason'] = reason;
    }
    if (returnUrl !== null) {
      queryParams['returnUrl'] = returnUrl;
    }

    return this.router.createUrlTree([SIGN_IN_PATH], { queryParams });
  }

  /**
   * Opens P-01 after a request found the session ended. With the "session ended" marker (the server rejected the
   * refresh token) it carries the reason and the current screen; without it, plain `/sign-in`.
   */
  async redirectToSignIn(): Promise<void> {
    const expired = this.storage.isSessionEnded();
    await this.router.navigateByUrl(
      expired ? this.signInUrlTree(this.router.url, 'expired') : this.signInUrlTree(),
    );
  }

  private async signOutAfterRefresh(): Promise<void> {
    // A refresh that finished after clear() would store a new token and sign the user back in. So wait for this
    // tab's refresh, then hold the refresh lock: no tab can refresh while the token is revoked and removed.
    await this.refreshInProgress?.catch(() => false);
    await (this.locks !== null
      ? this.locks.request(REFRESH_LOCK_NAME, () => this.revokeAndClear())
      : this.revokeAndClear());

    await this.router.navigateByUrl(SIGN_IN_PATH, { replaceUrl: true });
  }

  private async revokeAndClear(): Promise<void> {
    // Read inside the lock: the newest token, also if another tab has just rotated it.
    const refreshToken = this.storage.getRefreshToken();
    if (refreshToken !== null) {
      try {
        await firstValueFrom(
          this.authClient.signOut({ refreshToken }).pipe(timeout(SIGN_OUT_TIMEOUT_MS)),
        );
      } catch {
        // No connection, too slow, or a server error: sign out on this device anyway (decision 4). The token stays
        // valid on the server until it expires, but no copy of it is left here.
      }
    }

    // Before the tokens go: the marker is gone, so other tabs read this as a sign-out, not as expiry.
    this.storage.clearSessionEnded();
    this.clear();
  }

  private onStorageChanged(): void {
    // What counts is whether the shared token is gone, whichever way: removed by sign-out, by a rejected refresh,
    // or with all of storage. A refreshed token or another key leaves it in place, so nothing happens.
    // Only a tab that was signed in leaves its page; a tab on P-01 (or sign-up) stays where it is.
    if (this.storage.getRefreshToken() !== null || this.accessToken() === null) {
      return;
    }

    // The tab that found the session expired wrote the marker before it removed the token (1.3-T4).
    const expired = this.storage.isSessionEnded();
    this.accessToken.set(null);
    this.timeZoneNotice.clear();
    void this.router.navigateByUrl(
      expired ? this.signInUrlTree(this.router.url, 'expired') : SIGN_IN_PATH,
      { replaceUrl: true },
    );
  }

  private refreshInOneTabAtATime(): Promise<boolean> {
    // Without Web Locks two tabs may send the same token; the server's 30-second grace period covers that case.
    return this.locks !== null
      ? this.locks.request(REFRESH_LOCK_NAME, () => this.refreshWithStoredToken(true))
      : this.refreshWithStoredToken(true);
  }

  private async refreshWithStoredToken(tryNewerToken: boolean): Promise<boolean> {
    // Read inside the lock: if another tab has just refreshed, this is its new (unused) token.
    const refreshToken = this.storage.getRefreshToken();
    if (refreshToken === null) {
      this.clear();
      return false;
    }

    try {
      this.setSession(await firstValueFrom(this.authClient.refreshSession({ refreshToken })));
      return true;
    } catch (error) {
      if (!isRejectedByServer(error)) {
        throw error;
      }

      // Without Web Locks, another tab may have used this token a moment ago and stored the new one: try that once.
      const newer = this.storage.getRefreshToken();
      if (tryNewerToken && newer !== null && newer !== refreshToken) {
        return this.refreshWithStoredToken(false);
      }

      // The server rejected the token: the session expired. The marker goes first, so another tab that sees the
      // token disappear knows why; the tokens are cleared before any redirect (no loop with `guestGuard`).
      this.storage.markSessionEnded();
      this.clear();
      return false;
    }
  }
}

/**
 * True for `401`: the server answers an unknown, expired, revoked or already used refresh token with `401`
 * (`auth.refresh_token_invalid`, see `AuthController.RefreshAsync`). The generated client throws the problem body for
 * responses that have one and a `SwaggerException` otherwise; both carry `status`.
 * Any other status is not a rejection of the token, which may still be valid: no connection (0), a timeout (`408`),
 * throttling (`429`), a malformed request (`400`), a proxy's `403`, or a server error (5xx).
 */
function isRejectedByServer(error: unknown): boolean {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? (error as { status: unknown }).status
      : undefined;
  return status === HttpStatusCode.Unauthorized;
}

/** An `HttpHandler` that sends straight to the backend with `Authorization: Bearer <token>` (no interceptors). */
function bearerHandler(backend: HttpBackend, token: () => string | null): HttpHandler {
  return {
    handle: (request: HttpRequest<unknown>) => {
      const accessToken = token();
      return backend.handle(
        accessToken === null
          ? request
          : request.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } }),
      );
    },
  };
}

/** What `changePassword` rejects with when the session ended before the call: the `401` the server would answer. */
function sessionEndedError(): { status: number; code: string } {
  return { status: HttpStatusCode.Unauthorized, code: ApiProblemDetailsCode.Auth_unauthorized };
}

/** The `code` of a problem body the generated client threw, or undefined for any other error. */
function problemCode(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error
    ? (error as { code: unknown }).code
    : undefined;
}
