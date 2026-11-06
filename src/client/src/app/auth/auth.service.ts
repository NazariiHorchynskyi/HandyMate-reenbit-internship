import { HttpBackend, HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL, AuthClient, AuthSessionResponse } from '../api/generated/api-client';
import { TokenStorage } from './token-storage';

/** The P-01 route. A placeholder page until 1.3-T3 builds the sign-in screen. */
export const SIGN_IN_ROUTE = 'sign-in';

/** The P-01 URL. */
export const SIGN_IN_PATH = `/${SIGN_IN_ROUTE}`;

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
  private readonly router = inject(Router);
  private readonly locks = inject(WEB_LOCKS);

  // Built on HttpBackend, not the app's HttpClient: the refresh call must not pass through the auth interceptor,
  // or a failed refresh would try to refresh itself.
  private readonly authClient = new AuthClient(
    new HttpClient(inject(HttpBackend)),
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
   * Gets a new token pair. All callers in this tab share one request, and other tabs wait for it (Web Locks).
   * Resolves `true` with a new access token, or `false` when the server rejected the refresh token: the session
   * has ended and the tokens are cleared. Rejects on a network or server error: the tokens are kept, so a later
   * request can try again.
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

  /** Forgets both tokens in this tab and in storage. Does not call the server: `signOut()` does. */
  clear(): void {
    this.accessToken.set(null);
    this.storage.clear();
  }

  /**
   * Where to go when the session has ended. 1.3-T4 adds the "Please sign in again. Your drafts are saved."
   * message and the return URL here.
   */
  signInUrlTree(): UrlTree {
    return this.router.parseUrl(SIGN_IN_PATH);
  }

  /** Opens P-01 after the session has ended. */
  async redirectToSignIn(): Promise<void> {
    await this.router.navigateByUrl(this.signInUrlTree());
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

    this.clear();
  }

  private onStorageChanged(): void {
    // What counts is whether the shared token is gone, whichever way: removed by sign-out, by a rejected refresh,
    // or with all of storage. A refreshed token or another key leaves it in place, so nothing happens.
    // Only a tab that was signed in leaves its page; a tab on P-01 (or sign-up) stays where it is.
    if (this.storage.getRefreshToken() !== null || this.accessToken() === null) {
      return;
    }

    this.accessToken.set(null);
    void this.router.navigateByUrl(SIGN_IN_PATH, { replaceUrl: true });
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

      this.clear();
      return false;
    }
  }
}

/**
 * True for a 4xx answer (the token is unknown, expired, revoked or already used). The generated client throws
 * the problem body for responses that have one and a `SwaggerException` otherwise; both carry `status`.
 * Status 0 (no connection) and 5xx are not a rejection: the token may still be valid.
 */
function isRejectedByServer(error: unknown): boolean {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? (error as { status: unknown }).status
      : undefined;
  return typeof status === 'number' && status >= 400 && status < 500;
}
