import { errorMessageFor, errorToMessage } from '../../api/error-messages';
import { ApiFieldError, ApiProblemDetails } from '../../api/generated/api-client';

/** The fields of the Change password form the server can return an error for; the confirmation is never sent. */
export type ChangePasswordField = 'currentPassword' | 'newPassword';

/** Where a failed "Change password" is shown: under the fields, or as a message for the whole form. */
export type ChangePasswordError =
  | {
      readonly kind: 'fields';
      readonly fields: Readonly<Partial<Record<ChangePasswordField, string>>>;
    }
  | { readonly kind: 'form'; readonly message: string };

const FIELDS: readonly ChangePasswordField[] = ['currentPassword', 'newPassword'];

/**
 * Maps anything `AuthService.changePassword` throws to what the form shows.
 * - `validation.failed` with errors on `currentPassword` or `newPassword` (`auth.current_password_wrong`,
 *   `auth.password_too_weak`, `auth.password_unchanged`): the text of each under its field.
 * - any other problem (`rate_limit.exceeded`, `validation.failed` with no known field, `server.unexpected`): the text
 *   of its code as a form message.
 * - no problem body (status 0, an unexpected status): the form message from `errorToMessage`.
 */
export function toChangePasswordError(error: unknown): ChangePasswordError {
  if (!isProblem(error)) {
    return { kind: 'form', message: errorToMessage(error) };
  }

  const fieldErrors: unknown[] = Array.isArray(error.errors) ? error.errors : [];
  const fields: Partial<Record<ChangePasswordField, string>> = {};
  for (const fieldError of fieldErrors.filter(isFieldError)) {
    // The server sends the JSON name (`currentPassword`); compare without case in case that ever changes.
    const field = FIELDS.find((name) => name.toLowerCase() === fieldError.field.toLowerCase());
    if (field !== undefined && fields[field] === undefined) {
      fields[field] = errorMessageFor(fieldError.code);
    }
  }
  if (Object.keys(fields).length > 0) {
    return { kind: 'fields', fields };
  }

  return { kind: 'form', message: errorMessageFor(error.code) };
}

function isProblem(error: unknown): error is ApiProblemDetails {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string'
  );
}

function isFieldError(value: unknown): value is ApiFieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { field?: unknown }).field === 'string' &&
    typeof (value as { code?: unknown }).code === 'string'
  );
}
