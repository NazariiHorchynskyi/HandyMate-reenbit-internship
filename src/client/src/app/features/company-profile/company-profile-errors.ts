import { errorMessageFor } from '../../api/error-messages';
import {
  ApiFieldError,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  SwaggerException,
} from '../../api/generated/api-client';

/** The fields of the Company profile screen that can show a text from the server. */
export type CompanyProfileField =
  'businessName' | 'phone1' | 'phone2' | 'address' | 'email' | 'logo';

/** The step of Save that failed: the profile `PUT`, or the logo `PUT` or `DELETE`. */
export type SaveStep = 'profile' | 'logo';

/**
 * Where a failed save is shown:
 * - `fields`: each text under its field (an address can have two);
 * - `conflict`: the warning banner "changed on another device" with Reload;
 * - `network`: the danger banner "Couldn't save. Check your signal…" with Try again; for no connection and for a server
 *   error alike (1.7-T3: the Provider can only try again either way);
 * - `logo`: a text under the logo card (too many uploads);
 * - `banner`: the danger banner with the text of the error code.
 */
export type CompanyProfileError =
  | { readonly kind: 'fields'; readonly fields: Partial<Record<CompanyProfileField, string[]>> }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'network' }
  | { readonly kind: 'logo'; readonly message: string }
  | { readonly kind: 'banner'; readonly message: string };

/**
 * Maps anything `ProvidersClient.updateProvider`, `uploadProviderLogo` or `removeProviderLogo` throws to what the
 * screen shows.
 * - `validation.failed` with errors of known fields: each text goes under its field. `phones` and `phones[0]` are
 *   the first phone, `phones[1]` the second.
 * - `resource.changed_elsewhere` (`409`): `conflict`, on any step.
 * - `rate_limit.exceeded` (`429`) on the logo step: its text under the logo card.
 * - `server.unexpected` (`500`), or no problem body with status 0 or 5xx (no connection, a proxy error): `network`.
 * - anything else: the text of its code as a banner.
 */
export function toCompanyProfileError(error: unknown, step: SaveStep): CompanyProfileError {
  if (isProblem(error)) {
    switch (error.code) {
      case ApiProblemDetailsCode.Resource_changed_elsewhere:
        return { kind: 'conflict' };
      case ApiProblemDetailsCode.Server_unexpected:
        return { kind: 'network' };
      case ApiProblemDetailsCode.Rate_limit_exceeded:
        return step === 'logo'
          ? { kind: 'logo', message: errorMessageFor(error.code) }
          : { kind: 'banner', message: errorMessageFor(error.code) };
      case ApiProblemDetailsCode.Validation_failed: {
        const fields = fieldsOf(error);
        return fields === null
          ? { kind: 'banner', message: errorMessageFor(error.code) }
          : { kind: 'fields', fields };
      }
      default:
        return { kind: 'banner', message: errorMessageFor(error.code) };
    }
  }

  if (error instanceof SwaggerException) {
    if (error.status === 0 || error.status >= 500) {
      return { kind: 'network' };
    }
    switch (error.status) {
      case 409:
        return { kind: 'conflict' };
      case 429:
        return step === 'logo'
          ? { kind: 'logo', message: errorMessageFor(ApiProblemDetailsCode.Rate_limit_exceeded) }
          : {
              kind: 'banner',
              message: errorMessageFor(ApiProblemDetailsCode.Rate_limit_exceeded),
            };
    }
  }
  return { kind: 'banner', message: errorMessageFor(undefined) };
}

function fieldsOf(
  problem: ApiProblemDetails,
): Partial<Record<CompanyProfileField, string[]>> | null {
  const fields: Partial<Record<CompanyProfileField, string[]>> = {};
  const fieldErrors: unknown[] = Array.isArray(problem.errors) ? problem.errors : [];
  for (const fieldError of fieldErrors.filter(isFieldError)) {
    const field = toField(fieldError.field);
    if (field === null) {
      continue;
    }
    const message = errorMessageFor(fieldError.code);
    const messages = (fields[field] ??= []);
    if (!messages.includes(message)) {
      messages.push(message);
    }
  }
  return Object.keys(fields).length > 0 ? fields : null;
}

function toField(name: string): CompanyProfileField | null {
  // The server sends the JSON names (`businessName`, `phones[1]`); compare without case in case that ever changes.
  switch (name.toLowerCase()) {
    case 'businessname':
      return 'businessName';
    case 'phones':
    case 'phones[0]':
      return 'phone1';
    case 'phones[1]':
      return 'phone2';
    case 'address':
      return 'address';
    case 'email':
      return 'email';
    case 'logo':
      return 'logo';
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
