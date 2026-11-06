import { ValidationError, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';

/** Mirrors `SignUpCommandHandler.EmailMaxLength` on the server. */
export const EMAIL_MAX_LENGTH = 256;

/** Mirror `PasswordPolicy` (D2) on the server. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** The hint under the password field. It states the whole D2 rule. */
export const PASSWORD_HINT = 'At least 8 characters, with a capital letter and a digit.';

/** One D2 rule, checked on its own so each failed rule gets its own error. */
export type PasswordRule = 'length' | 'capital' | 'digit';

/** The error of each failed D2 rule, in the order they are listed. */
export const PASSWORD_TOO_SHORT_MESSAGE = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
export const PASSWORD_NO_CAPITAL_MESSAGE = 'Add a capital letter (A–Z).';
export const PASSWORD_NO_DIGIT_MESSAGE = 'Add a digit (0–9).';

export const PASSWORD_TOO_LONG_MESSAGE = `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;

/** The sign-up form's model: what the user types. */
export interface SignUpModel {
  email: string;
  password: string;
}

/**
 * The `kind` of each error on the sign-up fields. A `server` error carries the text the server returned for the field;
 * Signal Forms drops it on the next change of the field's value, so it disappears as soon as the user edits the field.
 */
export const SIGN_UP_ERROR = {
  emailInvalid: 'emailInvalid',
  passwordTooLong: 'passwordTooLong',
  passwordTooShort: 'passwordTooShort',
  passwordNoCapital: 'passwordNoCapital',
  passwordNoDigit: 'passwordNoDigit',
  server: 'server',
} as const;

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

/** Which D2 rules the password meets, each on its own. The ASCII ranges are as on the server. */
export function checkPasswordRules(value: string): Record<PasswordRule, boolean> {
  return {
    length: value.length >= PASSWORD_MIN_LENGTH,
    capital: /[A-Z]/.test(value),
    digit: /[0-9]/.test(value),
  };
}

/** D2: 8–128 characters with a capital letter and a digit. */
export function isStrongPassword(value: string): boolean {
  const rules = checkPasswordRules(value);
  return value.length <= PASSWORD_MAX_LENGTH && rules.length && rules.capital && rules.digit;
}

/** The email's error, or an empty list when it is valid. */
export function emailErrors(value: string): ValidationError.WithoutFieldTree[] {
  return isValidEmail(value)
    ? []
    : [
        {
          kind: SIGN_UP_ERROR.emailInvalid,
          message: errorMessageFor(ApiProblemDetailsCode.Auth_email_invalid),
        },
      ];
}

/** One error per unmet D2 rule, in the order they are listed, or an empty list when all are met. */
export function passwordErrors(value: string): ValidationError.WithoutFieldTree[] {
  if (value.length > PASSWORD_MAX_LENGTH) {
    return [{ kind: SIGN_UP_ERROR.passwordTooLong, message: PASSWORD_TOO_LONG_MESSAGE }];
  }
  const rules = checkPasswordRules(value);
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (!rules.length) {
    errors.push({ kind: SIGN_UP_ERROR.passwordTooShort, message: PASSWORD_TOO_SHORT_MESSAGE });
  }
  if (!rules.capital) {
    errors.push({ kind: SIGN_UP_ERROR.passwordNoCapital, message: PASSWORD_NO_CAPITAL_MESSAGE });
  }
  if (!rules.digit) {
    errors.push({ kind: SIGN_UP_ERROR.passwordNoDigit, message: PASSWORD_NO_DIGIT_MESSAGE });
  }
  return errors;
}

/** The client rules of the sign-up form (mirror of the server rules), as a Signal Forms schema. */
export const signUpSchema = schema<SignUpModel>((path) => {
  validate(path.email, ({ value }) => emailErrors(value()));
  validate(path.password, ({ value }) => passwordErrors(value()));
});

/** The words of each error, in order, as they are listed under the field. */
export function errorMessages(errors: readonly ValidationError[]): string[] {
  return errors.flatMap((error) => (error.message ? [error.message] : []));
}
