import { Injectable } from '@angular/core';

/** The `localStorage` key of the refresh token. */
export const REFRESH_TOKEN_KEY = 'serviceProvider.refreshToken';

/**
 * The `localStorage` key of the "session ended" marker (Design Note 1.3-T4): present when the server rejected the
 * refresh token, so other tabs can tell an expired session from a sign-out when the token disappears.
 */
export const SESSION_ENDED_KEY = 'serviceProvider.sessionEnded';

/**
 * Keeps the refresh token between visits, shared by all tabs (Design Note 1.3-T2, decision 1: `localStorage`,
 * because iPhone Safari blocks third-party cookies when the web app and the API are on different sites).
 * The access token is never stored: it lives only in memory (`AuthService`).
 *
 * The only place that knows where the token is kept, so moving to an HttpOnly cookie later changes this class
 * and the refresh call only.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  /** The stored refresh token, or null if there is none or storage cannot be read (e.g. blocked by the browser). */
  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setRefreshToken(token: string): void {
    try {
      localStorage.setItem(REFRESH_TOKEN_KEY, token);
    } catch {
      // Storage is blocked or full: the session still works in this tab until the page is reloaded.
    }
  }

  /** Removes the refresh token only; the "session ended" marker is separate (`clearSessionEnded`). */
  clear(): void {
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Nothing to clear if storage cannot be used.
    }
  }

  /** Remembers that the session expired. Written before the tokens are cleared, so other tabs see it first. */
  markSessionEnded(): void {
    try {
      localStorage.setItem(SESSION_ENDED_KEY, '1');
    } catch {
      // Blocked storage: other tabs just sign out without the message (accepted, Design Note 1.3-T4).
    }
  }

  /** True when the last session ended by expiry and nothing has signed in or out since. */
  isSessionEnded(): boolean {
    try {
      return localStorage.getItem(SESSION_ENDED_KEY) !== null;
    } catch {
      return false;
    }
  }

  clearSessionEnded(): void {
    try {
      localStorage.removeItem(SESSION_ENDED_KEY);
    } catch {
      // Nothing to clear if storage cannot be used.
    }
  }
}
