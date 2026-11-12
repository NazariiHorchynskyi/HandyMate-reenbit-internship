import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { errorToMessage, isAccountNotFound } from '../../../api/error-messages';
import { AuthClient, AuthSessionResponse } from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';
import { toSafeReturnUrl } from '../../../auth/return-url';

/** Where a successful sign-in goes when there is no safe return address. `/` leads to the first tab. */
export const AFTER_SIGN_IN_PATH = '/';

/**
 * A failed sign-in is always one message for the whole form, with no field errors, so nothing points at one field.
 * `accountNotFound`: the email has no account (`auth.account_not_found`, 1.4-T5), so the page offers to create one.
 */
export type SignInResult =
  | { readonly kind: 'success' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'failed'; readonly message: string; readonly accountNotFound?: true };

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
   * On success the session is stored through `AuthService` and the app goes to `returnUrl` (the screen an expired
   * session was on) or, when it is missing or not a safe in-app path, to `AFTER_SIGN_IN_PATH`, replacing sign-in
   * in the history. The address is checked here again (`toSafeReturnUrl`): it comes from the URL, which anyone can
   * edit, so this check is the one that protects. A failure is returned as the text of its code (`auth.invalid_credentials`,
   * `auth.account_not_found`, `rate_limit.exceeded`, …), or the network or fallback text when there is no problem body.
   */
  async signIn(email: string, password: string, returnUrl?: string | null): Promise<SignInResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    let response: AuthSessionResponse;
    try {
      response = await firstValueFrom(this.authClient.signIn({ email, password }));
    } catch (error) {
      this.sending.set(false);
      return isAccountNotFound(error)
        ? { kind: 'failed', message: errorToMessage(error), accountNotFound: true }
        : { kind: 'failed', message: errorToMessage(error) };
    }

    this.auth.setSession(response);
    try {
      // The button stays busy until the new page is shown.
      await this.goToReturnUrlOrHome(returnUrl);
    } finally {
      this.sending.set(false);
    }
    return { kind: 'success' };
  }

  /**
   * Goes to the safe return address. The user is signed in already, so if that navigation fails (the page is gone, a
   * guard refuses it, the router throws), they go to `AFTER_SIGN_IN_PATH` instead of staying on sign-in.
   */
  private async goToReturnUrlOrHome(returnUrl: string | null | undefined): Promise<void> {
    const target = toSafeReturnUrl(returnUrl);
    if (target !== null) {
      try {
        if (await this.router.navigateByUrl(target, { replaceUrl: true })) {
          return;
        }
      } catch {
        // Fall through to the home page.
      }
    }

    await this.router.navigateByUrl(AFTER_SIGN_IN_PATH, { replaceUrl: true });
  }
}
