/** What `jobDeleteText` reads of the Job. */
export interface JobDeleteFlags {
  readonly hasDraftDocuments: boolean;
  readonly hasExpenses: boolean;
}

/** The second sentence of "Delete this job?". Not built yet. */
export function jobDeleteText(_job: JobDeleteFlags): string | null {
  return null;
}
