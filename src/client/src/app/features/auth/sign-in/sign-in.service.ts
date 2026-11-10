import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { errorToMessage } from '../../../api/error-messages';
import { AuthClient, AuthSessionResponse } from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';

/** Where a successful sign-in goes. 1.3-T4 replaces it with the screen the expired session was on. */
export const AFTER_SIGN_IN_PATH = '/';

/**
 * A failed sign-in is always one message for the whole form: the server answers every wrong email or password
 * with the same `auth.invalid_credentials` and no field errors (D6), so nothing points at one field.
 */
export type SignInResult =
  | { readonly kind: 'success' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'failed'; readonly message: string };

/** Sends the one sign-in request and stores the session. */
@Injectable({ providedIn: 'root' })
export class SignInService {
  private readonly authClient = inject(AuthClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly sending = signal(false);

  /** True while the sign-in request is on its way, and until the page after it is shown. */
  readonly submitting = this.sending.asReadonly();

  /**
   * Sends `POST /api/auth/sign-in`. Only one request is sent at a time.
   * On success the session is stored through `AuthService` and the app goes to `AFTER_SIGN_IN_PATH`, replacing
   * sign-in in the history. A failure is returned as the text of its code (`auth.invalid_credentials`,
   * `rate_limit.exceeded`, …), or the network or fallback text when there is no problem body.
   */
  async signIn(email: string, password: string): Promise<SignInResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    let response: AuthSessionResponse;
    try {
      response = await firstValueFrom(this.authClient.signIn({ email, password }));
    } catch (error) {
      this.sending.set(false);
      return { kind: 'failed', message: errorToMessage(error) };
    }

    this.auth.setSession(response);
    try {
      // The button stays busy until the new page is shown.
      await this.router.navigateByUrl(AFTER_SIGN_IN_PATH, { replaceUrl: true });
    } finally {
      this.sending.set(false);
    }
    return { kind: 'success' };
  }
}
