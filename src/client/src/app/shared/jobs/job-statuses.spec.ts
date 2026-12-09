import { JobStatus } from '../../api/generated/api-client';
import { UNKNOWN_STATUS_LOOK } from '../ui/status-chip/status-chip';
import { JOB_STATUSES, jobStatusLook } from './job-statuses';

/*
 * The Job status registry (Design Note 3.5-T2b, section 4.1): exactly three statuses, each with its word and chip
 * family, defined in one place; any other value gets the neutral "Status unavailable" look.
 */

describe('Job statuses', () => {
  it('are exactly Active (info), Completed (success) and Canceled (danger), each with its word', () => {
    expect(Object.keys(JOB_STATUSES).sort()).toEqual(
      [JobStatus.Active, JobStatus.Canceled, JobStatus.Completed].sort(),
    );
    expect(JOB_STATUSES[JobStatus.Active]).toEqual({ word: 'Active', family: 'info' });
    expect(JOB_STATUSES[JobStatus.Completed]).toEqual({ word: 'Completed', family: 'success' });
    expect(JOB_STATUSES[JobStatus.Canceled]).toEqual({ word: 'Canceled', family: 'danger' });
    // `jobStatusLook` reads the same place, so every screen shows the same word and family.
    for (const status of Object.values(JobStatus)) {
      expect(jobStatusLook(status), status).toBe(JOB_STATUSES[status]);
    }
  });

  it('shows the neutral "Status unavailable" for a value that is not one of the three', () => {
    expect(jobStatusLook('Done')).toBe(UNKNOWN_STATUS_LOOK);
    // A name every object has is not a status either.
    expect(jobStatusLook('toString')).toBe(UNKNOWN_STATUS_LOOK);
    // The wire format is exact: another case is another value.
    expect(jobStatusLook('active')).toBe(UNKNOWN_STATUS_LOOK);
    expect(UNKNOWN_STATUS_LOOK).toEqual({ word: 'Status unavailable', family: 'neutral' });
  });
});
