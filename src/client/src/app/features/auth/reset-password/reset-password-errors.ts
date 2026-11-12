import { errorMessageFor, errorToMessage } from '../../../api/error-messages';
import {
  ApiFieldError,
  ApiProblemDetails,
  ApiProblemDetailsCode,
} from '../../../api/generated/api-client';

/**
 * Where a failed "Save password" is shown: under the field, as the "link expired" screen, or as a message for the
 * whole form.
 */
export type ResetPasswordError =
  | { readonly kind: 'fields'; readonly newPassword: string }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'form'; readonly message: string };

/**
 * Maps anything `AuthService.resetPassword` throws to what the screen shows.
 * - `auth.reset_link_invalid`: the link died while the user typed (`invalid`: the "This link has expired." screen).
 * - `validation.failed` with an error on `newPassword` (the server's weak-password rule): its text under the field.
 * - any other problem (`rate_limit.exceeded`, `validation.failed` with no known field, `server.unexpected`): the text
 *   of its code as a form message.
 * - no problem body (status 0, an unexpected status): the form message from `errorToMessage`.
 */
export function toResetPasswordError(error: unknown): ResetPasswordError {
  if (!isProblem(error)) {
    return { kind: 'form', message: errorToMessage(error) };
  }
  if (error.code === ApiProblemDetailsCode.Auth_reset_link_invalid) {
    return { kind: 'invalid' };
  }

  const fieldErrors: unknown[] = Array.isArray(error.errors) ? error.errors : [];
  // The server sends the JSON name (`newPassword`); compare without case in case that ever changes.
  const passwordError = fieldErrors
    .filter(isFieldError)
    .find((fieldError) => fieldError.field.toLowerCase() === 'newpassword');
  if (passwordError !== undefined) {
    return { kind: 'fields', newPassword: errorMessageFor(passwordError.code) };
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
