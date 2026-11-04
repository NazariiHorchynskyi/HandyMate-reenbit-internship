import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AccessTokenResponse, AuthClient } from '../../../api/generated/api-client';
import { SignUpError, toSignUpError } from './sign-up-errors';
import { SIGN_UP_SESSION } from './sign-up-session';
import { normalizeEmail } from './sign-up-validators';

export const SIGN_UP_PATH = '/sign-up';
export const SIGN_UP_PASSWORD_PATH = '/sign-up/password';

/** P-01 sign-in. It has no route until 1.3-T2 (#17) is merged. */
export const SIGN_IN_PATH = '/sign-in';

/** Where a new user lands: blank on main for now, the home page after #17 is merged. */
export const AFTER_SIGN_UP_PATH = '/';

export type SignUpSubmitResult =
  | { readonly kind: 'success' }
  /** A request is already being sent; nothing was done. */
  | { readonly kind: 'busy' }
  | SignUpError;

/** The browser's IANA time zone, e.g. `America/Chicago`, or undefined when it cannot tell. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/**
 * The state of one sign-up, shared by both steps: the email from step 1, the password typed on step 2 and
 * the request. Provided by the sign-up routes and reset when they are left, so it lives only in memory and
 * only while the user is signing up. Nothing goes to browser storage.
 */
@Injectable()
export class SignUpFlow {
  private readonly authClient = inject(AuthClient);
  private readonly session = inject(SIGN_UP_SESSION);
  private readonly router = inject(Router);

  private readonly emailValue = signal('');
  private readonly sending = signal(false);
  private pendingEmailError: string | null = null;

  /** The email from step 1, trimmed. */
  readonly email = this.emailValue.asReadonly();

  /** True while the sign-up request is on its way. */
  readonly submitting = this.sending.asReadonly();

  /** What the user typed on step 2, kept when they go back to step 1. Dropped on success and on leaving. */
  passwordDraft = '';

  setEmail(email: string): void {
    this.emailValue.set(normalizeEmail(email));
  }

  hasEmail(): boolean {
    return this.emailValue() !== '';
  }

  /** The server's error for the email, once: step 1 shows it under the field. */
  takeEmailError(): string | null {
    const error = this.pendingEmailError;
    this.pendingEmailError = null;
    return error;
  }

  /**
   * Sends the sign-up request with the browser's time zone. Only one request is sent at a time.
   * On success the response goes to `SIGN_UP_SESSION`, the password is dropped and the app goes to `/`.
   * An email error from the server takes the user back to step 1; every other error is returned for step 2.
   */
  async submit(password: string): Promise<SignUpSubmitResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    let response: AccessTokenResponse;
    try {
      response = await firstValueFrom(
        this.authClient.signUp({
          email: this.emailValue(),
          password,
          timeZoneId: browserTimeZone(),
        }),
      );
    } catch (error) {
      this.sending.set(false);
      return this.handleError(toSignUpError(error));
    }

    this.session.setSession(response);
    // The password is not needed any more; the rest is dropped when the sign-up routes are left.
    this.passwordDraft = '';
    try {
      // The button stays busy until the new page is shown.
      // Replaces step 2 in the history, so the phone's Back does not return into sign-up.
      await this.router.navigateByUrl(AFTER_SIGN_UP_PATH, { replaceUrl: true });
    } finally {
      this.sending.set(false);
    }
    return { kind: 'success' };
  }

  /** Forgets everything typed. */
  reset(): void {
    this.emailValue.set('');
    this.passwordDraft = '';
    this.pendingEmailError = null;
  }

  private async handleError(error: SignUpError): Promise<SignUpSubmitResult> {
    if (error.kind === 'fields' && error.email !== undefined) {
      this.pendingEmailError = error.email;
      await this.router.navigateByUrl(SIGN_UP_PATH, { replaceUrl: true });
    }
    return error;
  }
}
