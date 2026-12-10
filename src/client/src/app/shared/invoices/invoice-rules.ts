import { EstimateStatus, JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Invoice from the Job screen: an Active Job with no Invoice, and either no Estimate (Design
 * Note 5.2-T2, decision 7: the new Invoice form) or an Approved one (Design Note 5.7/5.8-T2, decision 4: the Invoice
 * was deleted, and Add invoice makes it again from the Estimate with `from-estimate`). The Job screen passes the Job's
 * `status`, `!!job.estimate`, `!!job.invoice` and `job.estimate?.status`. The new Invoice form leaves `estimateStatus`
 * out, so it never opens for a Job with an Estimate. The server refuses the same Jobs (5.2-T1: `job.locked`,
 * `job.completed_locked`, `invoice.estimate_exists`, `invoice.already_exists`; 5.7/5.8-T1:
 * `invoice.estimate_not_approved`).
 */
export function canAddInvoice(
  status: JobStatus,
  hasEstimate: boolean,
  hasInvoice: boolean,
  estimateStatus?: EstimateStatus,
): boolean {
  return (
    status === JobStatus.Active &&
    !hasInvoice &&
    (!hasEstimate || estimateStatus === EstimateStatus.Approved)
  );
}
