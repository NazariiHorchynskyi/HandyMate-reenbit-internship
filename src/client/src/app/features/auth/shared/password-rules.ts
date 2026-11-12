import { ValidationError } from '@angular/forms/signals';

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

/**
 * The `kind` of an error the server returned for a field. It carries the server's text; Signal Forms drops it on the
 * next change of the field's value, so it disappears as soon as the user edits the field.
 */
export const SERVER_ERROR = 'server';

/** The `kind` of each error of the D2 password rule. */
export const PASSWORD_ERROR = {
  tooLong: 'passwordTooLong',
  tooShort: 'passwordTooShort',
  noCapital: 'passwordNoCapital',
  noDigit: 'passwordNoDigit',
} as const;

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

/** One error per unmet D2 rule, in the order they are listed, or an empty list when all are met. */
export function passwordErrors(value: string): ValidationError.WithoutFieldTree[] {
  if (value.length > PASSWORD_MAX_LENGTH) {
    return [{ kind: PASSWORD_ERROR.tooLong, message: PASSWORD_TOO_LONG_MESSAGE }];
  }
  const rules = checkPasswordRules(value);
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (!rules.length) {
    errors.push({ kind: PASSWORD_ERROR.tooShort, message: PASSWORD_TOO_SHORT_MESSAGE });
  }
  if (!rules.capital) {
    errors.push({ kind: PASSWORD_ERROR.noCapital, message: PASSWORD_NO_CAPITAL_MESSAGE });
  }
  if (!rules.digit) {
    errors.push({ kind: PASSWORD_ERROR.noDigit, message: PASSWORD_NO_DIGIT_MESSAGE });
  }
  return errors;
}

/** The `kind` of the error of a confirmation that differs from the password. */
export const PASSWORD_MISMATCH_ERROR = 'passwordMismatch';
/** The error under "Confirm password" (EXPERIENCE.md P-26 uses the same words). */
export const PASSWORD_MISMATCH_MESSAGE = "Passwords don't match.";

/**
 * The error of "Confirm password": one when it differs from the password (an empty confirmation next to a typed
 * password too), or an empty list when the two are equal. The D2 rules stay on the password itself.
 */
export function confirmPasswordErrors(
  confirmation: string,
  password: string,
): ValidationError.WithoutFieldTree[] {
  return confirmation === password
    ? []
    : [{ kind: PASSWORD_MISMATCH_ERROR, message: PASSWORD_MISMATCH_MESSAGE }];
}
