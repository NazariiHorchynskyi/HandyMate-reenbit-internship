import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { JobTab } from '../job-groups';

/**
 * The tabs of the Jobs screen: Active, Completed and Canceled.
 *
 * Stub for 3.7-T2 (tests); the next task builds it.
 */
@Component({
  selector: 'app-job-tabs',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobTabs {
  readonly selected = input.required<JobTab>();
  readonly panelId = input('jobs-panel');
  /** A tab was chosen (tapped, or reached with the arrow keys). */
  readonly changed = output<JobTab>();
}
