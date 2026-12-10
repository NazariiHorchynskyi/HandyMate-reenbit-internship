import { EstimateStatus, JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Invoice from the Job screen (Design Note 5.2-T2, decision 7): an Active Job with no Estimate
 * and no Invoice. The Job screen and the new Invoice form pass the Job's `status`, `!!job.estimate` and
 * `!!job.invoice`. The server refuses the same Jobs on create (5.2-T1: `job.locked`, `job.completed_locked`,
 * `invoice.estimate_exists`, `invoice.already_exists`). A Job with an Approved Estimate whose Invoice was deleted gets
 * its Invoice again from the server (`from-estimate`, 5.7/5.8-T1); this rule takes it in 5.7/5.8-T2.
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
