import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';

/** "Couldn't load…": the My Items list that failed to load, and a failed Reload in the item form. */
export const ITEM_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** "Couldn't delete…": a delete that failed, on the My Items list or at the top of the Edit item form (2.4-T6c). */
export const ITEM_DELETE_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** A field of the item form, by the name the server gives it in a `400`. */
export type ItemField = 'name' | 'unitPrice' | 'type' | 'taxStatus';

export interface ItemFieldError {
  readonly field: ItemField;
  readonly message: string;
}

/**
 * Where a failed call of the item form is shown:
 * - `fields`: each text under its field, in the order the server sent them;
 * - `conflict`: the amber banner "changed on another device" with Reload;
 * - `notFound`: the item is gone (Edit closes the form);
 * - `network`: the red banner "Couldn't save…" with Try again, for no connection and a server error alike;
 * - `banner`: the red banner with the text of the error code.
 */
export type ItemError =
  | { readonly kind: 'fields'; readonly errors: readonly ItemFieldError[] }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'notFound' }
  | { readonly kind: 'network' }
  | { readonly kind: 'banner'; readonly message: string };

const FIELDS: readonly ItemField[] = ['name', 'unitPrice', 'type', 'taxStatus'];

/**
 * Maps anything `create`, `update` or `get` of `CatalogItemService` fails with to what the form shows. The generated
 * client throws the problem body itself when there is one, else a `SwaggerException`; both have `status`, and only
 * the body has `code`, so this reads the two and never `instanceof` (Design Note 2.4-T6b).
 * - `resource.changed_elsewhere` (`409`): `conflict`; `resource.not_found` (`404`): `notFound`;
 * - `validation.failed` (`400`) with errors of known fields: `fields`; without any: the code's text as a banner;
 * - `server.unexpected` (`500`), or no code with status 0 or 5xx (no connection, a proxy error): `network`;
 * - with no code, a `404` or `409` as above and a `429` as `rate_limit.exceeded`;
 * - anything else, `rate_limit.exceeded` (`429`) included: the text of its code as a banner.
 */
export function toItemError(error: unknown): ItemError {
  const code = read(error, 'code');
  if (typeof code === 'string') {
    switch (code) {
      case ApiProblemDetailsCode.Resource_changed_elsewhere:
        return { kind: 'conflict' };
      case ApiProblemDetailsCode.Resource_not_found:
        return { kind: 'notFound' };
      case ApiProblemDetailsCode.Server_unexpected:
        return { kind: 'network' };
      case ApiProblemDetailsCode.Validation_failed: {
        const errors = fieldErrorsOf(read(error, 'errors'));
        return errors.length === 0
          ? { kind: 'banner', message: errorMessageFor(code) }
          : { kind: 'fields', errors };
      }
      default:
        return { kind: 'banner', message: errorMessageFor(code) };
    }
  }

  const status = read(error, 'status');
  if (typeof status === 'number') {
    if (status === 0 || status >= 500) {
      return { kind: 'network' };
    }
    switch (status) {
      case 404:
        return { kind: 'notFound' };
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

function fieldErrorsOf(list: unknown): ItemFieldError[] {
  const errors: ItemFieldError[] = [];
  for (const item of Array.isArray(list) ? list : []) {
    const field = read(item, 'field');
    const code = read(item, 'code');
    if (typeof field !== 'string' || typeof code !== 'string') {
      continue;
    }
    // The server sends the JSON names; compared without case in case that ever changes.
    const known = FIELDS.find((name) => name.toLowerCase() === field.toLowerCase());
    // One text per field: the server sends at most one, and a repeat is shown once.
    if (known !== undefined && !errors.some((e) => e.field === known)) {
      errors.push({ field: known, message: errorMessageFor(code) });
    }
  }
  return errors;
}

function read(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}
