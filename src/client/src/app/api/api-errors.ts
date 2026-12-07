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

/**
 * A failed call that means "the record was canceled": a `410`, as the problem body `estimate.canceled` (parsed by the
 * generated client), as a `SwaggerException` with status 410 (also when wrapped in `cause`), or as a bare object with
 * `status` 410. The Customer's page shows "This estimate was canceled." for it (4.7-T2).
 */
export function isGone(error: unknown): boolean {
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 410;
  }
  const problem = cause as { code?: unknown; status?: unknown } | undefined;
  return problem?.code === ApiProblemDetailsCode.Estimate_canceled || problem?.status === 410;
}
