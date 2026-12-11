import { EstimateStatus, JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Invoice from the Job screen (Design Note 5.2-T2, decision 7): an Active Job with no Estimate
 * and no Invoice. The Job screen and the new Invoice form pass the Job's `status`, `!!job.estimate` and
 * `!!job.invoice`; Choose job and Add invoice of the Invoices list pass the Jobs list item's `status`, `hasEstimate`
 * and `hasInvoice` (Design Note 5.6-T1). The server refuses the same Jobs on create (5.2-T1: `job.locked`,
 * `job.completed_locked`, `invoice.estimate_exists`, `invoice.already_exists`). A Job with an Approved Estimate whose
 * Invoice was deleted is not listed in Choose job (the BA's answer of 11 Dec, Design Note 5.6-T1); it gets its Invoice
 * again from the server (`from-estimate`, 5.7/5.8-T1), and this rule takes it in 5.7/5.8-T2.
 */
export function canAddInvoice(
  status: JobStatus,
  hasEstimate: boolean,
  hasInvoice: boolean,
  estimateStatus?: EstimateStatus,
): boolean {
  void estimateStatus; // Stub until the build (Design Note 5.7/5.8-T2, decision 4).
  return status === JobStatus.Active && !hasEstimate && !hasInvoice;
}
