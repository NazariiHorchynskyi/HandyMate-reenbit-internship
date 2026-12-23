import { errorMessageFor } from '../../api/error-messages';
import { ApiFieldErrorCode, ApiProblemDetailsCode } from '../../api/generated/api-client';

/** The red banner of a failed Delete visit, with Try again (BUG-050). */
export const VISIT_DELETE_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** The fields of the Visit sheet, in screen order. */
export const VISIT_FIELDS = ['date', 'start', 'end', 'purpose'] as const;

export type VisitField = (typeof VISIT_FIELDS)[number];

export interface VisitFieldError {
  readonly field: VisitField;
  readonly message: string;
}

/**
 * Where a failed `addVisit`, `updateVisit` or `deleteVisit` of `JobService` is shown (Design Note 3.3-T3):
 * - `fields`: each text under its field, in the order the server sent them, a text once per field;
 * - `network`: the danger banner "Couldn't save…" (a delete: "Couldn't delete…") with Try again, for no connection and a
 *   server error alike;
 * - `conflict`: the amber banner "changed on another device" with Reload (`409`, and the `400` codes of a Job or a
 *   Visit that changed: `job.visits_required`, `visit.past_locked`, `job.too_many_visits`);
 * - `gone`: the Job or the Visit does not exist (`404`);
 * - `banner`: the danger banner with the text of the error code, no action.
 */
export type VisitError =
  | { readonly kind: 'fields'; readonly errors: readonly VisitFieldError[] }
  | { readonly kind: 'network' }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'gone' }
  | { readonly kind: 'banner'; readonly message: string };

/** The server's names of the Visit's fields (in a `400`), without case, by the sheet's own name. */
const SERVER_FIELDS: Readonly<Record<string, VisitField>> = {
  date: 'date',
  starttime: 'start',
  endtime: 'end',
  purpose: 'purpose',
};

/** `400` codes that mean the Job or the Visit is no longer as the sheet saw it: as a `409` for the Provider. */
const CHANGED_CODES: readonly string[] = [
  ApiFieldErrorCode.Job_visits_required,
  ApiFieldErrorCode.Visit_past_locked,
  ApiFieldErrorCode.Job_too_many_visits,
];

/**
 * Maps anything `addVisit`, `updateVisit` or `deleteVisit` fails with to what the Visit sheet shows. The generated
 * client throws the problem body itself when there is one, else a `SwaggerException`; both have `status`, and only the
 * body has `code`, so this reads the two and never `instanceof` (as `toJobError` does).
 * - status 0 or 5xx (no connection, a proxy error, whatever the code) or `server.unexpected`: `network`;
 * - `409` or `resource.changed_elsewhere`, or `validation.failed` with one of `CHANGED_CODES` on any field: `conflict`;
 * - `404` or `resource.not_found`: `gone`;
 * - `validation.failed` with errors of the four fields: `fields`; with errors of other fields only (`job.locked` on
 *   `jobId`): the text of the first one's code as a banner; with no errors: the text of `validation.failed`;
 * - with no code, a `429` as `rate_limit.exceeded`; anything else: the text of its code as a banner.
 */
export function toVisitError(error: unknown): VisitError {
  const code = read(error, 'code');
  const status = read(error, 'status');
  if (
    code === ApiProblemDetailsCode.Server_unexpected ||
    (typeof status === 'number' && (status === 0 || status >= 500))
  ) {
    return { kind: 'network' };
  }
  if (typeof code === 'string' && CHANGED_CODES.includes(code)) {
    return { kind: 'conflict' };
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

function fromValidation(list: unknown): VisitError {
  const errors: VisitFieldError[] = [];
  const seen = new Set<string>();
  let other: string | undefined;
  for (const item of Array.isArray(list) ? list : []) {
    const field = read(item, 'field');
    const code = read(item, 'code');
    if (typeof field !== 'string' || typeof code !== 'string') {
      continue;
    }
    if (CHANGED_CODES.includes(code)) {
      return { kind: 'conflict' };
    }
    // The server sends the JSON names; compared without case in case that ever changes.
    const known = SERVER_FIELDS[field.toLowerCase()];
    if (known === undefined) {
      other ??= errorMessageFor(code);
    } else if (!seen.has(`${known}/${code}`)) {
      seen.add(`${known}/${code}`);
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
