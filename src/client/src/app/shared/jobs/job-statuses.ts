import { JobStatus } from '../../api/generated/api-client';
import { StatusFamily } from '../ui/status-chip/status-chip';

/** How a Job status shows: its word and the chip family of its colour (DESIGN.md "Status chip"). */
export interface JobStatusLook {
  readonly word: string;
  readonly family: StatusFamily;
}

/**
 * The three Job statuses in one place for every screen (Story 3.5, EXPERIENCE.md "Status chip"): Active info,
 * Completed success, Canceled danger (Design Note 3.5-T2b, decision 1).
 *
 * Stub for 3.5-T2b; 3.5-T2c builds it.
 */
export const JOB_STATUSES: Readonly<Record<JobStatus, JobStatusLook>> = {
  [JobStatus.Active]: { word: '', family: 'neutral' },
  [JobStatus.Completed]: { word: '', family: 'neutral' },
  [JobStatus.Canceled]: { word: '', family: 'neutral' },
};

/**
 * The look of `status`; any value that is not one of the three throws "Unknown job status: <value>".
 *
 * Stub for 3.5-T2b; 3.5-T2c builds it.
 */
export function jobStatusLook(status: string): JobStatusLook {
  return JOB_STATUSES[status as JobStatus];
}
