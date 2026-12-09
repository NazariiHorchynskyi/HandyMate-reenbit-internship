import { JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Estimate (Design Note 4.5-T1, decision C2; Design Note 4.14-T1): an Active Job with no
 * Estimate. The Job screen and the new Estimate form pass the Job's `status` and `!!job.estimate`; Choose job passes
 * the Jobs list item's `status` and `hasEstimate`. The server refuses the same Jobs on create, and also a Job with an
 * Invoice (`job.invoiced`). Epic 5 adds `hasInvoice` here (and to the Jobs list item) when Invoices exist; until then
 * a Job with an Invoice passes, and the server's `job.invoiced` refuses it on Save.
 */
// Stub until the build (5.2-T2, step 3): `hasInvoice` is not read yet.
export function canAddEstimate(
  status: JobStatus,
  hasEstimate: boolean,
  hasInvoice = false,
): boolean {
  void hasInvoice;
  return status === JobStatus.Active && !hasEstimate;
}
