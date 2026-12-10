/*
 * The URLs of the Estimate screens that only the Estimates feature opens. The Line item helpers and the texts the
 * shared document form uses are in `shared/documents/document-views.ts`.
 */

/** The edit form of the Estimate `id` of the Job `jobId`. */
export function estimateEditUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/estimates/${id}/edit`;
}

/** The revise form of the Rejected Estimate `id` of the Job `jobId`. */
export function estimateReviseUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/estimates/${id}/revise`;
}
