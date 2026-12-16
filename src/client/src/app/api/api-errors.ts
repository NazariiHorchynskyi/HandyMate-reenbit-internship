import {
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  SwaggerException,
} from './generated/api-client';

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
 * A failed call the server refused as a bad request: a `400`, as the problem body `validation.failed` (parsed by the
 * generated client), as a `SwaggerException` with status 400 (a body that could not be parsed, also when wrapped in
 * `cause`), or as a bare object with `status` 400.
 */
export function isBadRequest(error: unknown): boolean {
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 400;
  }
  const problem = cause as { code?: unknown; status?: unknown } | undefined;
  return problem?.code === ApiProblemDetailsCode.Validation_failed || problem?.status === 400;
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

/** What a failed call carries: its `cause` when wrapped, else the error itself (the problem body or a `SwaggerException`). */
export function problemOf(error: unknown): Record<string, unknown> | undefined {
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  return typeof cause === 'object' && cause !== null
    ? (cause as Record<string, unknown>)
    : undefined;
}

/**
 * A failed answer that means "this Estimate was answered already": the problem body `estimate.already_answered`, which
 * carries the saved `answer`. The Customer's page shows that answer, not an error (4.8-T2).
 */
export function isAlreadyAnswered(error: unknown): boolean {
  return problemOf(error)?.['code'] === ApiProblemDetailsCode.Estimate_already_answered;
}

/**
 * A failed Pay that means "this Invoice was answered already": the problem body `invoice.already_answered`, which
 * carries the saved `invoiceAnswer`. The Customer's Invoice page shows that answer, not an error (5.9-T2).
 */
export function isInvoiceAlreadyAnswered(error: unknown): boolean {
  return problemOf(error)?.['code'] === ApiProblemDetailsCode.Invoice_already_answered;
}

/**
 * A failed answer that means "the Estimate changed after the page read it": the problem body
 * `resource.changed_elsewhere` (`409`). The Customer's page then shows "This estimate was just updated." (4.8-T2).
 */
export function isChangedElsewhere(error: unknown): boolean {
  return problemOf(error)?.['code'] === ApiProblemDetailsCode.Resource_changed_elsewhere;
}

/** The HTTP status of a failed call: the problem body's or a `SwaggerException`'s `status` (0 for no connection), else `undefined`. */
export function statusOf(error: unknown): number | undefined {
  const status = problemOf(error)?.['status'];
  return typeof status === 'number' ? status : undefined;
}

/**
 * A failure of Generate link that means the screen is out of date: `400 validation.failed` with `fieldCode` (the
 * Estimate's `estimate.not_draft`, the Invoice's `invoice.not_pending`), `409` (changed elsewhere) or `404` (gone). The
 * Estimate and Invoice screens read the document again, with no banner (Design Note 5.3-T2, decision 1). The Invoice
 * screen's Paid in cash answers the same failures the same way (Design Note 5.10-T2, decision 7).
 */
export function readsAgainAfterGenerate(error: unknown, fieldCode: ApiFieldErrorCode): boolean {
  if (isNotFound(error)) {
    return true;
  }
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 409;
  }
  const problem = cause as Partial<ApiProblemDetails> | undefined;
  if (
    problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere ||
    problem?.status === 409
  ) {
    return true;
  }
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) => fieldError?.code === fieldCode,
    )
  );
}
