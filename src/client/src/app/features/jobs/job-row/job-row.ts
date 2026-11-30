import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { JobListItemResponse } from '../../../api/generated/api-client';

/**
 * One Job of the Jobs list: the whole row is the link to `/jobs/{id}`; `opened` fires on the tap.
 *
 * Stub for 3.7-T2 (tests); the next task builds it.
 */
@Component({
  selector: 'app-job-row',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobRow {
  readonly job = input.required<JobListItemResponse>();
  /** The row was tapped. */
  readonly opened = output();
}
