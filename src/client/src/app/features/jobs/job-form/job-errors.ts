import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';

/**
 * The parts of the Job form (New job; Edit job shows only `address` and `description`), in screen order, by the name the
 * server gives them in a `400`.
 */
export const JOB_FIELDS = ['customerId', 'address', 'description', 'visits'] as const;

export type JobField = (typeof JOB_FIELDS)[number];

export interface JobFieldError {
  readonly field: JobField;
  readonly message: string;
}

/**
 * Where a failed `JobService.create` or `JobService.update` (Edit job) is shown:
 * - `fields`: each text under its part, in the order the server sent them, a text once per part;
 * - `customerGone` (New job only): the chosen Customer is gone (deleted on another device, Story 2.3), so Choose
 *   customer opens to choose another one;
 * - `network`: the red banner "Couldn't save…" with Try again, for no connection and a server error alike;
 * - `banner`: the red banner with the text of the error code, no Try again (a `visit.*` code, `429`, anything unknown);
 * - `conflict` (Edit job only): the amber banner "This was changed on another device…" with Reload;
 * - `reload` (Edit job only): no banner; the Job is read again at once (it is locked, or gone).
 */
export type JobError =
  | { readonly kind: 'fields'; readonly errors: readonly JobFieldError[] }
  | { readonly kind: 'customerGone' }
  | { readonly kind: 'network' }
  | { readonly kind: 'banner'; readonly message: string }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'reload' };

/**
 * Maps anything `JobService.create` (New job) or `JobService.update` (Edit job) fails with to what the Job form shows.
 * The generated client throws the problem body itself when there is one, else a `SwaggerException`; both have
 * `status`, and only the body has `code`, so this reads the two and never `instanceof` (as `toItemError` does).
 * - `validation.failed` (`400`) with `job.customer_not_found`: `customerGone`, whatever else it says (the next Save
 *   says the rest again); with errors of the four known parts: `fields`; with errors of other fields only (the
 *   Visits' own, such as `visits[0].date`): the text of the first one's code as a banner; with no errors: the text of
 *   `validation.failed` as a banner;
 * - status 0 or 5xx (no connection, a proxy error, whatever the code) or `server.unexpected`: `network`;
 * - `resource.changed_elsewhere` or a `409`: `conflict`; `resource.not_found` or a `404`, and `validation.failed` with
 *   `job.locked` or `job.completed_locked` on `id`: `reload`. Only `PUT /api/jobs/{id}` answers these: a create never
 *   gets a `409`, a `404` or a Job rule on `id`, and New job shows the two kinds as a plain banner if it ever does;
 * - with no code, a `429` as `rate_limit.exceeded`;
 * - anything else, `rate_limit.exceeded` included: the text of its code as a banner.
 */
export function toJobError(error: unknown): JobError {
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
  if (
    code === ApiProblemDetailsCode.Resource_not_found ||
    status === 404 ||
    (code === ApiProblemDetailsCode.Validation_failed && isLockedJob(read(error, 'errors')))
  ) {
    return { kind: 'reload' };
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

function fromValidation(list: unknown): JobError {
  const errors: JobFieldError[] = [];
  const seen = new Set<string>();
  let other: string | undefined;
  for (const item of Array.isArray(list) ? list : []) {
    const field = read(item, 'field');
    const code = read(item, 'code');
    if (typeof field !== 'string' || typeof code !== 'string') {
      continue;
    }
    if (code === ApiProblemDetailsCode.Job_customer_not_found) {
      return { kind: 'customerGone' };
    }
    // The server sends the JSON names; compared without case in case that ever changes.
    const known = JOB_FIELDS.find((name) => name.toLowerCase() === field.toLowerCase());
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

/** The Job rules that lock a Job against an edit (Design Note 3.6-T1), sent on `id`. */
const LOCKED_JOB_CODES: readonly string[] = [
  ApiProblemDetailsCode.Job_locked,
  ApiProblemDetailsCode.Job_completed_locked,
];

function isLockedJob(list: unknown): boolean {
  return (Array.isArray(list) ? list : []).some((item) => {
    const field = read(item, 'field');
    const code = read(item, 'code');
    return (
      typeof field === 'string' &&
      field.toLowerCase() === 'id' &&
      typeof code === 'string' &&
      LOCKED_JOB_CODES.includes(code)
    );
  });
}

function read(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}
