import { errorMessageFor } from '../../api/error-messages';
import {
  ApiFieldError,
  ApiProblemDetails,
  ApiProblemDetailsCode,
} from '../../api/generated/api-client';

/** P-23's own text for a save that did not reach the server or failed on it (Design Note 1.8-T2, 4.6). */
export const COULD_NOT_SAVE_MESSAGE =
  "Couldn't save. Check your signal and try again. Nothing you typed is lost.";

export type TaxAndTimeZoneField = 'taxName' | 'taxRate' | 'timeZoneId';

/** Where a failed save is shown: under the fields, as the 409 warning with Reload, or as a danger banner. */
export type TaxAndTimeZoneError =
  | {
      readonly kind: 'fields';
      readonly taxName?: string;
      readonly taxRate?: string;
      readonly timeZoneId?: string;
    }
  | { readonly kind: 'conflict'; readonly message: string }
  | { readonly kind: 'form'; readonly message: string; readonly canRetry: boolean };

/**
 * Maps anything `ProvidersClient.updateTaxAndTimeZone` throws to what P-23 shows (Design Note 1.8-T3, section 6):
 * - `validation.failed` with errors of known fields: each text under its field;
 * - `resource.changed_elsewhere` (409): the warning banner with Reload;
 * - no problem body (status 0, a proxy error) or `server.unexpected`: "Couldn't save…" with Try again;
 * - `rate_limit.exceeded`: its own text with Try again;
 * - anything else (`resource.not_found`, `validation.failed` with no known field): the text of its code, no action.
 */
export function toTaxAndTimeZoneError(error: unknown): TaxAndTimeZoneError {
  if (!isProblem(error)) {
    return { kind: 'form', message: COULD_NOT_SAVE_MESSAGE, canRetry: true };
  }

  switch (error.code) {
    case ApiProblemDetailsCode.Server_unexpected:
      return { kind: 'form', message: COULD_NOT_SAVE_MESSAGE, canRetry: true };
    case ApiProblemDetailsCode.Rate_limit_exceeded:
      return { kind: 'form', message: errorMessageFor(error.code), canRetry: true };
    case ApiProblemDetailsCode.Resource_changed_elsewhere:
      return { kind: 'conflict', message: errorMessageFor(error.code) };
  }

  const fields: Partial<Record<TaxAndTimeZoneField, string>> = {};
  const fieldErrors: unknown[] = Array.isArray(error.errors) ? error.errors : [];
  for (const fieldError of fieldErrors.filter(isFieldError)) {
    const field = toField(fieldError);
    if (field !== null && fields[field] === undefined) {
      fields[field] = errorMessageFor(fieldError.code);
    }
  }
  if (Object.keys(fields).length > 0) {
    return { kind: 'fields', ...fields };
  }
  return { kind: 'form', message: errorMessageFor(error.code), canRetry: false };
}

function toField(fieldError: ApiFieldError): TaxAndTimeZoneField | null {
  // The server sends the JSON names; compare without case in case that ever changes.
  switch (fieldError.field.toLowerCase()) {
    case 'taxname':
      return 'taxName';
    case 'taxrate':
      return 'taxRate';
    case 'timezoneid':
      return 'timeZoneId';
    default:
      return null;
  }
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
