import { JobListItemResponse, JobResponse } from '../../api/generated/api-client';

/** The Job chosen on the new Estimate form opened from the Estimates list (Design Note 4.14-T1, data flow 5). */
export interface JobChoice {
  readonly id: string;
  readonly description: string;
  readonly customerName: string;
  /** None when the Job has no address. */
  readonly address?: string;
  /** The Customer's first phone, 10 digits; none when the Customer has no phone. */
  readonly firstPhone?: string;
}

/** The Jobs Choose job lists. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
export function jobsToChoose(items: readonly JobListItemResponse[]): JobListItemResponse[] {
  void items;
  return [];
}

/** The Jobs that contain every word of `text`. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
export function searchJobs(
  items: readonly JobListItemResponse[],
  text: string,
): JobListItemResponse[] {
  void items;
  void text;
  return [];
}

/** The chosen Job from its Jobs list item. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
export function jobChoiceOf(item: JobListItemResponse): JobChoice {
  return { id: item.id, description: '', customerName: '' };
}

/** The chosen Job from the Job as read again. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
export function jobChoiceFromJob(job: JobResponse): JobChoice {
  return { id: job.id, description: '', customerName: '' };
}
