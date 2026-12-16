import { JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Estimate (Design Note 4.5-T1, decision C2; Design Note 4.14-T1; Design Note 5.2-T2, decision
 * 7; Design Note 5.6-T1): an Active Job with no Estimate and no Invoice. The Job screen and the new Estimate form pass
 * the Job's `status`, `!!job.estimate` and `!!job.invoice`; Choose job and Add estimate of the Estimates list pass the
 * Jobs list item's `status`, `hasEstimate` and `hasInvoice` (from 5.6), so a Job with an Invoice is not offered. The
 * server refuses the same Jobs on create.
 */
export function canAddEstimate(
  status: JobStatus,
  hasEstimate: boolean,
  hasInvoice: boolean,
): boolean {
  return status === JobStatus.Active && !hasEstimate && !hasInvoice;
}
