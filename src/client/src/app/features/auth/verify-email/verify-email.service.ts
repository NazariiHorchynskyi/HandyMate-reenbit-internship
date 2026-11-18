import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorToMessage } from '../../../api/error-messages';
import { ApiProblemDetailsCode, EmailConfirmationClient } from '../../../api/generated/api-client';

/** Where Continue goes: into the app. A signed-out user is sent to sign-in by the guard of that page. */
export const HOME_PATH = '/';

/** What the verify-email page shows after the link is checked. */
export type ConfirmEmailResult =
  /** `204`: the email is confirmed now, or was already. */
  | { readonly kind: 'confirmed' }
  /** `400 auth.confirmation_link_invalid`: a wrong, changed or expired link, or an unknown account. */
  | { readonly kind: 'invalid' }
  /** Anything else (too many attempts, no connection, a server error): the link may still be good, so try again. */
  | { readonly kind: 'failed'; readonly message: string };

/** What the verify-email page shows after a new link was asked for. */
export type ResendLinkResult =
  /** `202`: the server accepted the request. It answers the same when nothing was sent, so this is no promise of an email. */
  | { readonly kind: 'accepted' }
  /** Anything else (too many attempts, no connection, a server error). */
  | { readonly kind: 'failed'; readonly message: string };

/** Checks the link of the confirmation email and asks for a new one (Story 1.2). It needs no signed-in user. */
@Injectable({ providedIn: 'root' })
export class VerifyEmailService {
  private readonly client = inject(EmailConfirmationClient);

  /** Sends `POST /api/auth/confirm-email` with the `userId` and `token` of the link. */
  async confirm(userId: string, token: string): Promise<ConfirmEmailResult> {
    try {
      await firstValueFrom(this.client.confirmEmail({ userId, token }));
      return { kind: 'confirmed' };
    } catch (error) {
      return isLinkInvalid(error)
        ? { kind: 'invalid' }
        : { kind: 'failed', message: errorToMessage(error) };
    }
  }

  /** Sends `POST /api/auth/resend-confirmation-by-link` with the `userId` of the link, for a link that does not work. */
  async resend(userId: string): Promise<ResendLinkResult> {
    try {
      await firstValueFrom(this.client.resendConfirmationByLink({ userId }));
      return { kind: 'accepted' };
    } catch (error) {
      return { kind: 'failed', message: errorToMessage(error) };
    }
  }
}

function isLinkInvalid(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === ApiProblemDetailsCode.Auth_confirmation_link_invalid
  );
}
