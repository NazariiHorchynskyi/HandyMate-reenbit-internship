import { Injectable } from '@angular/core';

/** The `localStorage` key of the refresh token. */
export const REFRESH_TOKEN_KEY = 'serviceProvider.refreshToken';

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

  clear(): void {
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Nothing to clear if storage cannot be used.
    }
  }
}
