/*
 * For specs that need the Jobs list: made-up rows and Visits of `GET /api/jobs`.
 */

import {
  JobListItemResponse,
  JobListVisitResponse,
  JobStatus,
} from '../../api/generated/api-client';

/** A Jobs list row for specs: Active with no Visit, no address and no phone, unless `more` says otherwise. */
export function jobListItem(
  description: string,
  more: Partial<JobListItemResponse> = {},
): JobListItemResponse {
  return {
    id: `id-${description}`,
    description,
    status: JobStatus.Active,
    address: undefined,
    customerName: 'Oakridge Apartments',
    customerPhones: [],
    nextVisit: undefined,
    lastVisit: undefined,
    paidOn: undefined,
    canceledOn: undefined,
    hasEstimate: false,
    hasInvoice: false,
    ...more,
  };
}

/** A Visit of the Jobs list for specs: `date` as `2026-11-30`, 8:00 to 9:00 AM. */
export function jobListVisit(date: string, purpose = 'Look at it'): JobListVisitResponse {
  return { date, startTime: '08:00:00', endTime: '09:00:00', purpose };
}
