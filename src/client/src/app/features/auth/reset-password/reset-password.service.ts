import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { errorToMessage, isAccountNotFound } from '../../../api/error-messages';
import { AuthService } from '../../../auth/auth.service';
import { ResetPasswordError, toResetPasswordError } from './reset-password-errors';

/** Where a successful reset goes: the user is signed in, so `/` opens the first tab, as after sign-in. */
export const AFTER_RESET_PASSWORD_PATH = '/';

/**
 * A rejected "send the link" request is one message for the whole form. `accountNotFound`: the email has no account
 * (`auth.account_not_found`, 1.4-T5), so the page offers to create one.
 */
export type RequestResetResult =
  | { readonly kind: 'sent' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'failed'; readonly message: string; readonly accountNotFound?: true };

/**
 * `valid`: the link works. `invalid`: it is wrong, changed, expired or used. `failed`: the check itself could not be
 * made (throttling, no connection, a server error), which says nothing about the link.
 */
export type CheckResetLinkResult =
  | { readonly kind: 'valid' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'failed'; readonly message: string };

export type ResetPasswordResult =
  { readonly kind: 'success' } | { readonly kind: 'busy' } | ResetPasswordError;

/**
 * The three calls of the reset password page (Story 1.4): ask for the link, check the link, set the new password.
 * Only one runs at a time; a call made meanwhile answers `busy` and sends nothing. Nothing here logs or keeps the
 * link's token.
 */
@Injectable({ providedIn: 'root' })
export class ResetPasswordService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly sending = signal(false);

  /** True while a call is on its way, and after a successful reset until the page after it is shown. */
  readonly submitting = this.sending.asReadonly();

  /**
   * Asks the server to email a reset link. `sent` only for a registered email; an email with no account fails with
   * `accountNotFound` (1.4-T5). A failure is returned as the text of its code.
   */
  async request(email: string): Promise<RequestResetResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    try {
      await this.auth.requestPasswordReset(email);
      return { kind: 'sent' };
    } catch (error) {
      return isAccountNotFound(error)
        ? { kind: 'failed', message: errorToMessage(error), accountNotFound: true }
        : { kind: 'failed', message: errorToMessage(error) };
    } finally {
      this.sending.set(false);
    }
  }

  /** Asks the server whether the link from the email still works. */
  async check(userId: string, token: string): Promise<CheckResetLinkResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    try {
      return (await this.auth.checkResetLink(userId, token))
        ? { kind: 'valid' }
        : { kind: 'invalid' };
    } catch (error) {
      return { kind: 'failed', message: errorToMessage(error) };
    } finally {
      this.sending.set(false);
    }
  }

  /**
   * Sets the new password. On success `AuthService` stores the session (the user is signed in) and the app goes to `/`,
   * replacing the reset page in the history; the service stays busy until that page is shown. A refused or failed
   * navigation is tried once more and then ignored, since the user is signed in either way. A failure is returned as a field text, the
   * "link expired" screen or a form message (`toResetPasswordError`); nothing navigates then.
   */
  async reset(userId: string, token: string, newPassword: string): Promise<ResetPasswordResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    try {
      try {
        await this.auth.resetPassword(userId, token, newPassword);
      } catch (error) {
        return toResetPasswordError(error);
      }

      await this.goHome();
      return { kind: 'success' };
    } finally {
      this.sending.set(false);
    }
  }

  /**
   * Goes to `AFTER_RESET_PASSWORD_PATH`. The password is changed and the session stored, so a navigation that is
   * refused or throws is tried once more (as `SignInService` falls back to `/`), and a second failure shows no error:
   * the page then has nothing left to save.
   */
  private async goHome(): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (await this.router.navigateByUrl(AFTER_RESET_PASSWORD_PATH, { replaceUrl: true })) {
          return;
        }
      } catch {
        // Try once more, then give up quietly.
      }
    }
  }
}
