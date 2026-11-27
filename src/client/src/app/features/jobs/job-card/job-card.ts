import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { JobStatus } from '../../../api/generated/api-client';

/**
 * The Job card at the top of the Job screen: the whole description (never cut off), then "Created MM/DD/YYYY" from
 * `createdOn` and the status word.
 *
 * Stub for 3.4-T1b; 3.4-T1c builds it.
 */
@Component({
  selector: 'app-job-card',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobCard {
  readonly description = input.required<string>();
  /** The day the Job was created, `yyyy-MM-dd`. */
  readonly createdOn = input.required<string>();
  readonly status = input.required<JobStatus>();
}
