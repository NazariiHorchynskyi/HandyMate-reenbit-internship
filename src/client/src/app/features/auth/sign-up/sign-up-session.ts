import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { AccessTokenResponse } from '../../../api/generated/api-client';

/** Where sign-up puts the answer of a successful `POST /api/auth/sign-up`. */
export interface SignUpSession {
  setSession(response: AccessTokenResponse): void;
}

/**
 * Stand-in for the session of 1.3-T2 (#17) until that branch is merged: it keeps the response in memory only,
 * never in browser storage, so a reload forgets it.
 */
@Injectable({ providedIn: 'root' })
export class InMemorySignUpSession implements SignUpSession {
  private readonly current = signal<AccessTokenResponse | null>(null);

  readonly session = this.current.asReadonly();

  setSession(response: AccessTokenResponse): void {
    this.current.set(response);
  }
}

/**
 * The session sign-up signs the new user into.
 * After #17 is merged, provide `AuthService` here instead: `factory: () => inject(AuthService)`.
 * Its `setSession` takes the regenerated sign-up response, so this is the one line to change.
 */
export const SIGN_UP_SESSION = new InjectionToken<SignUpSession>('SIGN_UP_SESSION', {
  providedIn: 'root',
  factory: () => inject(InMemorySignUpSession),
});
