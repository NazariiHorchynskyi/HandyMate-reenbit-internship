import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';

/** Mirrors `SignUpCommandHandler.EmailMaxLength` on the server. */
export const EMAIL_MAX_LENGTH = 256;

/** Mirror `PasswordPolicy` (D2) on the server. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** The hint under the password field. It states the whole D2 rule. */
export const PASSWORD_HINT = 'At least 8 characters, with a capital letter and a digit.';

export const PASSWORD_TOO_LONG_MESSAGE = `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;

/**
 * Error keys set on the sign-up controls. `server` holds the text of an error the server returned for the field;
 * Reactive Forms drops it on the next change, so it disappears as soon as the user edits the field.
 */
export interface SignUpFieldErrors {
  emailInvalid?: true;
  passwordTooWeak?: true;
  passwordTooLong?: true;
  server?: string;
}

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

/** D2: 8–128 characters with a capital letter and a digit, the ASCII ranges as on the server. */
export function isStrongPassword(value: string): boolean {
  return (
    value.length >= PASSWORD_MIN_LENGTH &&
    value.length <= PASSWORD_MAX_LENGTH &&
    /[A-Z]/.test(value) &&
    /[0-9]/.test(value)
  );
}

export const emailValidator: ValidatorFn = (control: AbstractControl<string>) =>
  isValidEmail(control.value ?? '') ? null : ({ emailInvalid: true } satisfies SignUpFieldErrors);

export const passwordValidator: ValidatorFn = (control: AbstractControl<string>) => {
  const value = control.value ?? '';
  if (value.length > PASSWORD_MAX_LENGTH) {
    return { passwordTooLong: true } satisfies SignUpFieldErrors;
  }
  return isStrongPassword(value) ? null : ({ passwordTooWeak: true } satisfies SignUpFieldErrors);
};

/** The words shown under a field for its errors, or null when it has none. */
export function fieldErrorMessage(errors: ValidationErrors | null): string | null {
  const fieldErrors = errors as SignUpFieldErrors | null;
  if (fieldErrors === null) {
    return null;
  }
  if (fieldErrors.server !== undefined) {
    return fieldErrors.server;
  }
  if (fieldErrors.emailInvalid) {
    return errorMessageFor(ApiProblemDetailsCode.Auth_email_invalid);
  }
  if (fieldErrors.passwordTooLong) {
    return PASSWORD_TOO_LONG_MESSAGE;
  }
  if (fieldErrors.passwordTooWeak) {
    return errorMessageFor(ApiProblemDetailsCode.Auth_password_too_weak);
  }
  return null;
}
