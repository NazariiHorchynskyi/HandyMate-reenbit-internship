import { ApiProblemDetailsCode, SwaggerException } from '../../api/generated/api-client';
import { errorMessageFor } from '../../api/error-messages';

/**
 * Where a text from the server goes. The index is the row of the list the server was sent (empty rows are not sent),
 * and the form maps it back to its own row.
 */
export type CustomerFieldTarget =
  | { readonly field: 'name' }
  | { readonly field: 'email' }
  | { readonly field: 'phone'; readonly index: number }
  | { readonly field: 'address'; readonly index: number }
  | { readonly field: 'otherLabel'; readonly index: number }
  | { readonly field: 'onSiteName' }
  | { readonly field: 'onSitePhone' }
  | { readonly field: 'notes' };

export interface CustomerFieldError {
  readonly target: CustomerFieldTarget;
  readonly message: string;
}

/**
 * Where a failed save is shown:
 * - `fields`: each text under its field, in the order the server sent them;
 * - `conflict`: the warning banner "changed on another device" with Reload;
 * - `duplicate`: the amber banner under Phone, naming the Customer that has the number;
 * - `notFound`: the card says "This customer no longer exists.";
 * - `cannotBeDeleted` (a delete only): the Customer has a Job now: the amber banner, and Delete customer goes;
 * - `network`: the danger banner "Couldn't save. Check your signal…" with Try again, for no connection and for a
 *   server error alike (as on the Company profile);
 * - `banner`: the danger banner with the text of the error code.
 */
export type CustomerError =
  | { readonly kind: 'fields'; readonly errors: readonly CustomerFieldError[] }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'duplicate'; readonly id: string; readonly name: string }
  | { readonly kind: 'notFound' }
  | { readonly kind: 'cannotBeDeleted' }
  | { readonly kind: 'network' }
  | { readonly kind: 'banner'; readonly message: string };

/** The problem body the generated client throws (it is parsed from the response, so the code is a plain string). */
interface Problem {
  readonly code: string;
  readonly errors?: unknown;
  readonly duplicate?: unknown;
}

/**
 * Maps anything `createCustomer`, `updateCustomer`, `archiveCustomer`, `restoreCustomer`, `deleteCustomer` or
 * `getCustomer` throws to what the screen shows.
 * - `customer.duplicate_phone` (`409`) with `duplicate { id, name }`: `duplicate`;
 * - `customer.cannot_be_deleted` (`409`): `cannotBeDeleted`;
 * - `resource.changed_elsewhere` (`409`): `conflict`;
 * - `resource.not_found` (`404`): `notFound`; a `404` without the code is `network`;
 * - `validation.failed` (`400`) with errors of known fields: `fields`, the texts of their codes (`phones[1]`,
 *   `addresses[0].text`, …); without any: the code's text as a banner;
 * - `server.unexpected` (`500`), or no problem body with status 0 or 5xx (no connection, a proxy error): `network`;
 * - anything else, `rate_limit.exceeded` (`429`) included: the text of its code as a banner.
 */
export function toCustomerError(error: unknown): CustomerError {
  if (isProblem(error)) {
    switch (error.code) {
      case ApiProblemDetailsCode.Customer_duplicate_phone: {
        const duplicate = duplicateOf(error.duplicate);
        return duplicate === null
          ? { kind: 'banner', message: errorMessageFor(error.code) }
          : { kind: 'duplicate', ...duplicate };
      }
      case ApiProblemDetailsCode.Customer_cannot_be_deleted:
        return { kind: 'cannotBeDeleted' };
      case ApiProblemDetailsCode.Resource_changed_elsewhere:
        return { kind: 'conflict' };
      case ApiProblemDetailsCode.Resource_not_found:
        return { kind: 'notFound' };
      case ApiProblemDetailsCode.Server_unexpected:
        return { kind: 'network' };
      case ApiProblemDetailsCode.Validation_failed: {
        const errors = fieldErrorsOf(error);
        return errors.length === 0
          ? { kind: 'banner', message: errorMessageFor(error.code) }
          : { kind: 'fields', errors };
      }
      default:
        return { kind: 'banner', message: errorMessageFor(error.code) };
    }
  }

  if (error instanceof SwaggerException) {
    // A 404 with no body is not the API's answer (a proxy, a stopped app): it does not say that the Customer is gone, and
    // the form must not drop what was typed for it.
    if (error.status === 0 || error.status === 404 || error.status >= 500) {
      return { kind: 'network' };
    }
    switch (error.status) {
      case 409:
        return { kind: 'conflict' };
      case 429:
        return {
          kind: 'banner',
          message: errorMessageFor(ApiProblemDetailsCode.Rate_limit_exceeded),
        };
    }
  }
  return { kind: 'banner', message: errorMessageFor(undefined) };
}

function fieldErrorsOf(problem: Problem): CustomerFieldError[] {
  const errors: CustomerFieldError[] = [];
  const list: unknown[] = Array.isArray(problem.errors) ? problem.errors : [];
  for (const item of list) {
    if (!isFieldError(item)) {
      continue;
    }
    const target = targetOf(item.field);
    if (target === null) {
      continue;
    }
    const message = errorMessageFor(item.code);
    // A repeated text for one field is shown once.
    const same = (known: CustomerFieldError) =>
      known.message === message && sameTarget(known.target, target);
    if (!errors.some(same)) {
      errors.push({ target, message });
    }
  }
  return errors;
}

/**
 * The server sends the JSON names; they are compared without case in case that ever changes. `phones` (too many) is
 * shown under the first phone, `addresses` (too many) and `addresses[i].label` under the Address text.
 */
function targetOf(name: string): CustomerFieldTarget | null {
  const field = name.toLowerCase();
  switch (field) {
    case 'name':
      return { field: 'name' };
    case 'email':
      return { field: 'email' };
    case 'phones':
      return { field: 'phone', index: 0 };
    case 'addresses':
      return { field: 'address', index: 0 };
    case 'onsitecontactname':
      return { field: 'onSiteName' };
    case 'onsitecontactphone':
      return { field: 'onSitePhone' };
    case 'privatenotes':
      return { field: 'notes' };
  }

  const phone = /^phones\[(\d+)\]$/.exec(field);
  if (phone) {
    return { field: 'phone', index: Number(phone[1]) };
  }
  const address = /^addresses\[(\d+)\](?:\.(text|label|otherlabel))?$/.exec(field);
  if (address) {
    const index = Number(address[1]);
    return address[2] === 'otherlabel'
      ? { field: 'otherLabel', index }
      : { field: 'address', index };
  }
  return null;
}

function sameTarget(a: CustomerFieldTarget, b: CustomerFieldTarget): boolean {
  return (
    a.field === b.field &&
    ('index' in a ? a.index : undefined) === ('index' in b ? b.index : undefined)
  );
}

function duplicateOf(value: unknown): { id: string; name: string } | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { id, name } = value as { id?: unknown; name?: unknown };
  return typeof id === 'string' && id.length > 0 && typeof name === 'string' ? { id, name } : null;
}

function isProblem(error: unknown): error is Problem {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string'
  );
}

function isFieldError(value: unknown): value is { field: string; code: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { field?: unknown }).field === 'string' &&
    typeof (value as { code?: unknown }).code === 'string'
  );
}
