import { errorMessageFor } from '../../api/error-messages';
import { ApiFieldErrorCode, ApiProblemDetailsCode } from '../../api/generated/api-client';

/** The red banner of a failed Delete (Design Note 6.2-T2, decision 7). */
export const EXPENSE_DELETE_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** The fields of the New expense sheet, in screen order, by the names the server gives them in a `400`. */
export const EXPENSE_FIELDS = ['name', 'amount'] as const;

export type ExpenseField = (typeof EXPENSE_FIELDS)[number];

export interface ExpenseFieldError {
  readonly field: ExpenseField;
  readonly message: string;
}

/**
 * Where a failed `addExpense` of `JobService` is shown (Design Note 6.1-T2):
 * - `network`: the danger banner "Couldn't save…" with Try again, for no connection and a server error alike;
 * - `conflict`: the amber banner "changed on another device" with Reload (`409`);
 * - `gone`: the Job does not exist (`404`): the sheet closes and the Job is read again;
 * - `tooMany`: the Job has 20 expenses (`expense.too_many`): the sheet closes and the Job is read again, with no banner;
 * - `fields`: each text under its field, in the order the server sent them, one text per field;
 * - `banner`: the danger banner with the text of the error code.
 */
export type ExpenseError =
  | { readonly kind: 'network' }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'gone' }
  | { readonly kind: 'tooMany' }
  | { readonly kind: 'fields'; readonly errors: readonly ExpenseFieldError[] }
  | { readonly kind: 'banner'; readonly message: string };

/**
 * Maps anything `addExpense` fails with to what the New expense sheet shows, in the order of `toVisitError`. The
 * generated client throws the problem body itself when there is one, else a `SwaggerException`; both have `status`, and
 * only the body has `code`, so this reads the two and never `instanceof`.
 * - status 0 or 5xx (no connection, a proxy error, whatever the code) or `server.unexpected`: `network`;
 * - `409` or `resource.changed_elsewhere`: `conflict`;
 * - `404` or `resource.not_found`: `gone`;
 * - `validation.failed` with `expense.too_many` on any field: `tooMany`; with errors of `name` or `amount`: `fields`;
 *   with errors of other fields only: the text of the first one's code as a banner; with none: the text of
 *   `validation.failed`;
 * - with no code, a `429` as `rate_limit.exceeded`; anything else: the text of its code as a banner.
 */
export function toExpenseError(error: unknown): ExpenseError {
  const code = read(error, 'code');
  const status = read(error, 'status');
  if (
    code === ApiProblemDetailsCode.Server_unexpected ||
    (typeof status === 'number' && (status === 0 || status >= 500))
  ) {
    return { kind: 'network' };
  }
  if (code === ApiProblemDetailsCode.Resource_changed_elsewhere || status === 409) {
    return { kind: 'conflict' };
  }
  if (code === ApiProblemDetailsCode.Resource_not_found || status === 404) {
    return { kind: 'gone' };
  }
  if (typeof code === 'string') {
    return code === ApiProblemDetailsCode.Validation_failed
      ? fromValidation(read(error, 'errors'))
      : { kind: 'banner', message: errorMessageFor(code) };
  }
  if (status === 429) {
    return { kind: 'banner', message: errorMessageFor(ApiProblemDetailsCode.Rate_limit_exceeded) };
  }
  return { kind: 'banner', message: errorMessageFor(undefined) };
}

function fromValidation(list: unknown): ExpenseError {
  const errors: ExpenseFieldError[] = [];
  let other: string | undefined;
  for (const item of Array.isArray(list) ? list : []) {
    const field = read(item, 'field');
    const code = read(item, 'code');
    if (typeof field !== 'string' || typeof code !== 'string') {
      continue;
    }
    if (code === ApiFieldErrorCode.Expense_too_many) {
      return { kind: 'tooMany' };
    }
    // The server sends the JSON names; compared without case in case that ever changes.
    const known = EXPENSE_FIELDS.find((name) => name === field.toLowerCase());
    if (known === undefined) {
      other ??= errorMessageFor(code);
    } else if (!errors.some((e) => e.field === known)) {
      // One text per field, as the sheet shows one error at a time.
      errors.push({ field: known, message: errorMessageFor(code) });
    }
  }
  if (errors.length > 0) {
    return { kind: 'fields', errors };
  }
  return {
    kind: 'banner',
    message: other ?? errorMessageFor(ApiProblemDetailsCode.Validation_failed),
  };
}

function read(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}
