import { EstimateStatus, JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Invoice: an Active Job with no Invoice, and either no Estimate (Design Note 5.2-T2,
 * decision 7: the new Invoice form) or an Approved one (Design Note 5.7/5.8-T2, decision 4: the Invoice was deleted,
 * and Add invoice makes it again from the Estimate with `from-estimate`). The Job screen passes the Job's `status`,
 * `!!job.estimate`, `!!job.invoice` and `job.estimate?.status`, so a Job with an Approved Estimate and no Invoice gets
 * `from-estimate` there. The new Invoice form, Choose job and Add invoice of the Invoices list pass three arguments
 * (Choose job and the list pass the Jobs list item's `status`, `hasEstimate` and `hasInvoice`, Design Note 5.6-T1),
 * so such a Job is not offered there (the BA's answer of 11 Dec, Design Note 5.6-T1). The server refuses the same
 * Jobs (5.2-T1: `job.locked`, `job.completed_locked`, `invoice.estimate_exists`, `invoice.already_exists`;
 * 5.7/5.8-T1: `invoice.estimate_not_approved`).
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
