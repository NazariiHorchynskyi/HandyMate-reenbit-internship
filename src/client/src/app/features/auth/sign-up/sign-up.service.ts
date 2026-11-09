import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthClient, AuthSessionResponse } from '../../../api/generated/api-client';
import { SignUpError, toSignUpError } from './sign-up-errors';
import { SIGN_UP_SESSION } from './sign-up-session';

export const SIGN_IN_PATH = '/sign-in';
export const AFTER_SIGN_UP_PATH = '/';

export type SignUpResult = { readonly kind: 'success' } | { readonly kind: 'busy' } | SignUpError;

/** The browser's IANA time zone, e.g. `America/Chicago`, or undefined when it cannot tell. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Sends the one sign-up request and signs the new user in. */
@Injectable({ providedIn: 'root' })
export class SignUpService {
  private readonly authClient = inject(AuthClient);
  private readonly session = inject(SIGN_UP_SESSION);
  private readonly router = inject(Router);

  private readonly sending = signal(false);

  /** True while the sign-up request is on its way, and until the page after it is shown. */
  readonly submitting = this.sending.asReadonly();

  /**
   * Sends `POST /api/auth/sign-up` with the browser's time zone. Only one request is sent at a time.
   * On success the response goes to `SIGN_UP_SESSION` and the app goes to `/`, replacing sign-up in the history.
   * A failure is returned as field or form errors.
   */
  async signUp(email: string, password: string): Promise<SignUpResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    let response: AuthSessionResponse;
    try {
      response = await firstValueFrom(
        this.authClient.signUp({ email, password, timeZoneId: browserTimeZone() }),
      );
    } catch (error) {
      this.sending.set(false);
      return toSignUpError(error);
    }

    this.session.setSession(response);
    try {
      // The button stays busy until the new page is shown.
      await this.router.navigateByUrl(AFTER_SIGN_UP_PATH, { replaceUrl: true });
    } finally {
      this.sending.set(false);
    }
    return { kind: 'success' };
  }
}
