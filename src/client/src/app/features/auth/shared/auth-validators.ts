import { ValidationError } from '@angular/forms/signals';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';

/** Mirrors `SignUpCommandHandler.EmailMaxLength` on the server (sign-in uses the same limit). */
export const EMAIL_MAX_LENGTH = 256;

/** The `kind` of the error of an email that fails the rule below, on sign-up and sign-in. */
export const EMAIL_INVALID_ERROR = 'emailInvalid';

// Looser than the server's MailAddress check on purpose: it catches typos, and the server has the last word.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The email without the spaces around it, as it is checked and sent. */
export function normalizeEmail(value: string): string {
  return value.trim();
}

export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  return email.length > 0 && email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email);
}

/** The email's error, or an empty list when it is valid. */
export function emailErrors(value: string): ValidationError.WithoutFieldTree[] {
  return isValidEmail(value)
    ? []
    : [
        {
          kind: EMAIL_INVALID_ERROR,
          message: errorMessageFor(ApiProblemDetailsCode.Auth_email_invalid),
        },
      ];
}

/** The words of each error, in order, as they are listed under the field. */
export function errorMessages(errors: readonly ValidationError[]): string[] {
  return errors.flatMap((error) => (error.message ? [error.message] : []));
}
