import { JobResponse, JobStatus } from '../../api/generated/api-client';

/**
 * Whether a Job takes a new Estimate, so the Job screen offers **Add estimate** and the new Estimate form opens
 * (Design Note 4.5-T1, decision C2): an Active Job with no Estimate. The server refuses the same Jobs on create, and
 * also a Job with an Invoice (`job.invoiced`). Epic 5 adds `&& !job.invoice` here when `JobResponse` gets
 * its `invoice` object.
 */
export function canAddEstimate(job: JobResponse): boolean {
  return job.status === JobStatus.Active && !job.estimate;
}
