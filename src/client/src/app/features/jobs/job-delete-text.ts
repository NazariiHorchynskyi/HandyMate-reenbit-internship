/** The red banner of a failed Delete job, with Try again (BUG-050). */
export const JOB_DELETE_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** What `jobDeleteText` reads of the Job (`JobResponse` has both). */
export interface JobDeleteFlags {
  readonly hasDraftDocuments: boolean;
  readonly hasExpenses: boolean;
}

/**
 * The second sentence of "Delete this job?" (Design Note 3.6-T2, decision D1; `layouts/job-edit/delete_job_confirm`):
 * what a delete removes besides the Job and its Visits, or `null` when nothing else (the dialog then has a title only).
 * `hasDraftDocuments` is true while the Job has a Draft Estimate (Story 4.1) or a Pending Invoice, both
 * shown as Pending (BUG-053); `hasExpenses` is true while the Job has an Expense (Story 6.1).
 */
export function jobDeleteText(job: JobDeleteFlags): string | null {
  if (job.hasDraftDocuments && job.hasExpenses) {
    return 'Its pending documents and expenses will be deleted too.';
  }
  if (job.hasDraftDocuments) {
    return 'Its pending documents will be deleted too.';
  }
  return job.hasExpenses ? 'Its expenses will be deleted too.' : null;
}
