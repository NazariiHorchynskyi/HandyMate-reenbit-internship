import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';

/** The parts of the New job form, in screen order, by the name the server gives them in a `400`. */
export const JOB_FIELDS = ['customerId', 'address', 'description', 'visits'] as const;

export type JobField = (typeof JOB_FIELDS)[number];

export interface JobFieldError {
  readonly field: JobField;
  readonly message: string;
}

/**
 * Where a failed `JobService.create` is shown:
 * - `fields`: each text under its part (`job.customer_not_found` is the Customer's own error), in the order the server
 *   sent them, a text once per part;
 * - `network`: the red banner "Couldn't save…" with Try again, for no connection and a server error alike;
 * - `banner`: the red banner with the text of the error code, no Try again (a `visit.*` code, `429`, anything unknown).
 */
export type JobError =
  | { readonly kind: 'fields'; readonly errors: readonly JobFieldError[] }
  | { readonly kind: 'network' }
  | { readonly kind: 'banner'; readonly message: string }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'reload' };

/**
 * Maps anything `JobService.create` fails with to what the form shows. The generated client throws the problem body
 * itself when there is one, else a `SwaggerException`; both have `status`, and only the body has `code`, so this reads
 * the two and never `instanceof` (as `toItemError` does).
 * - `validation.failed` (`400`) with errors of the four known parts: `fields`; with errors of other fields only (the
 *   Visits' own, such as `visits[0].date`): the text of the first one's code as a banner; with no errors: the text of
 *   `validation.failed` as a banner;
 * - status 0 or 5xx (no connection, a proxy error, whatever the code) or `server.unexpected`: `network`;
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

function read(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}
