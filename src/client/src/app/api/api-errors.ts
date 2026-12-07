import { ApiProblemDetailsCode, SwaggerException } from './generated/api-client';

/**
 * A failed call that means "the record is gone": a `404`, as the problem body `resource.not_found` (parsed by the
 * generated client), as a `SwaggerException` with status 404 (also when wrapped in `cause`), or as a bare object with
 * `status` 404.
 */
export function isNotFound(error: unknown): boolean {
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 404;
  }
  const problem = cause as { code?: unknown; status?: unknown } | undefined;
  return problem?.code === ApiProblemDetailsCode.Resource_not_found || problem?.status === 404;
}

/** A stub until the build of 4.7-T2. */
export function isGone(error: unknown): boolean {
  return error === 'not built yet';
}
