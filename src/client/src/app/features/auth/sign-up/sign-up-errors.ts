import { errorMessageFor, errorToMessage } from '../../../api/error-messages';
import {
  ApiFieldError,
  ApiProblemDetails,
  ApiProblemDetailsCode,
} from '../../../api/generated/api-client';

/** Where a failed sign-up is shown: under the fields, or as a message for the whole form. */
export type SignUpError =
  | { readonly kind: 'fields'; readonly email?: string; readonly password?: string }
  | { readonly kind: 'form'; readonly message: string };

type SignUpField = 'email' | 'password';

/**
 * Maps anything `AuthClient.signUp` throws to what the screen shows.
 * - `validation.failed` with errors of known fields: each text goes under its field.
 * - `auth.sign_up_failed` (the email is registered): its generic D6 text under the email field. It never says
 *   that the email is registered.
 * - any other problem (`rate_limit.exceeded`, `validation.failed` with no known field, `server.unexpected`):
 *   the text of its code as a form message.
 * - no problem body (status 0, an unexpected status): the form message from `errorToMessage`.
 */
export function toSignUpError(error: unknown): SignUpError {
  if (!isProblem(error)) {
    return { kind: 'form', message: errorToMessage(error) };
  }
  if (error.code === ApiProblemDetailsCode.Auth_sign_up_failed) {
    return { kind: 'fields', email: errorMessageFor(error.code) };
  }

  const fields: Partial<Record<SignUpField, string>> = {};
  const fieldErrors: unknown[] = Array.isArray(error.errors) ? error.errors : [];
  for (const fieldError of fieldErrors.filter(isFieldError)) {
    const field = toSignUpField(fieldError);
    if (field !== null && fields[field] === undefined) {
      fields[field] = errorMessageFor(fieldError.code);
    }
  }

  if (fields.email !== undefined || fields.password !== undefined) {
    return { kind: 'fields', ...fields };
  }
  return { kind: 'form', message: errorMessageFor(error.code) };
}

function toSignUpField(fieldError: ApiFieldError): SignUpField | null {
  // The server sends the JSON names (`email`); compare without case in case that ever changes.
  const field = fieldError.field.toLowerCase();
  return field === 'email' || field === 'password' ? field : null;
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
