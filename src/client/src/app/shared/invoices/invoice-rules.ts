import { JobStatus } from '../../api/generated/api-client';

/** Stub until the build (5.2-T2, step 3). */
export function canAddInvoice(
  status: JobStatus,
  hasEstimate: boolean,
  hasInvoice: boolean,
): boolean {
  throw new Error(`canAddInvoice(${status}, ${hasEstimate}, ${hasInvoice}) is not built yet`);
}
