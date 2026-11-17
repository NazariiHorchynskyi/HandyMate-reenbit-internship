import { ValidationError, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import {
  SERVER_ERROR,
  confirmPasswordErrors,
  passwordErrors,
} from '../../shared/validation/password-rules';

/** The Change password form's model: what the user types. */
export interface ChangePasswordModel {
  currentPassword: string;
  newPassword: string;
  /** "Confirm new password": checked against `newPassword` on the client only, never sent. */
  confirmPassword: string;
}

export const EMPTY_CHANGE_PASSWORD: ChangePasswordModel = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

/**
 * The `kind` of each error on the Change password fields that is not a D2 rule or "Passwords don't match." (those are
 * in `password-rules.ts`). A `server` error carries the text the server returned for the field.
 */
export const CHANGE_PASSWORD_ERROR = {
  currentPasswordEmpty: 'currentPasswordEmpty',
  passwordUnchanged: 'passwordUnchanged',
  server: SERVER_ERROR,
} as const;

/**
 * The current password's error: one when it is empty, as the server says (`auth.current_password_wrong`), so an empty
 * field sends no request. Whether it is right only the server can tell.
 */
export function currentPasswordErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value === ''
    ? [
        {
          kind: CHANGE_PASSWORD_ERROR.currentPasswordEmpty,
          message: errorMessageFor(ApiProblemDetailsCode.Auth_current_password_wrong),
        },
      ]
    : [];
}

/**
 * The new password's errors: one per broken D2 rule (EM13), or, when it meets them all, one when it equals the current
 * password (as on the server: compared exactly, case included).
 */
export function newPasswordErrors(
  value: string,
  currentPassword: string,
): ValidationError.WithoutFieldTree[] {
  const ruleErrors = passwordErrors(value);
  if (ruleErrors.length > 0) {
    return ruleErrors;
  }
  return value === currentPassword
    ? [
        {
          kind: CHANGE_PASSWORD_ERROR.passwordUnchanged,
          message: errorMessageFor(ApiProblemDetailsCode.Auth_password_unchanged),
        },
      ]
    : [];
}

/** The client rules of the Change password form (mirror of the server rules), as a Signal Forms schema. */
export const changePasswordSchema = schema<ChangePasswordModel>((path) => {
  validate(path.currentPassword, ({ value }) => currentPasswordErrors(value()));
  validate(path.newPassword, ({ value, valueOf }) =>
    newPasswordErrors(value(), valueOf(path.currentPassword)),
  );
  validate(path.confirmPassword, ({ value, valueOf }) =>
    confirmPasswordErrors(value(), valueOf(path.newPassword)),
  );
});

/** The words of each error, in order, as they are listed under the field. */
export function errorMessages(errors: readonly ValidationError[]): string[] {
  return errors.flatMap((error) => (error.message ? [error.message] : []));
}
