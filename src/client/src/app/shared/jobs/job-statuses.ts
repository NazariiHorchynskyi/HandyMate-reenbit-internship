import { JobStatus } from '../../api/generated/api-client';
import { StatusFamily, UNKNOWN_STATUS_LOOK } from '../ui/status-chip/status-chip';

/** How a Job status shows: its word and the chip family of its colour (DESIGN.md "Status chip"). */
export interface JobStatusLook {
  readonly word: string;
  readonly family: StatusFamily;
}

/**
 * The three Job statuses in one place for every screen (Story 3.5, EXPERIENCE.md "Status chip"): Active info,
 * Completed success, Canceled danger (Design Notes 3.5-T2b, decision 1, and 3.5-T2c).
 */
export const JOB_STATUSES: Readonly<Record<JobStatus, JobStatusLook>> = {
  [JobStatus.Active]: { word: 'Active', family: 'info' },
  [JobStatus.Completed]: { word: 'Completed', family: 'success' },
  [JobStatus.Canceled]: { word: 'Canceled', family: 'danger' },
};

/**
 * The look of `status`; any value that is not one of the three (another case, a name every object has such as
 * `toString`) gets `UNKNOWN_STATUS_LOOK`, so a status the client does not know yet never fails a screen.
 */
export function jobStatusLook(status: string): JobStatusLook {
  if (!Object.hasOwn(JOB_STATUSES, status)) {
    return UNKNOWN_STATUS_LOOK;
  }
  return JOB_STATUSES[status as JobStatus];
}
