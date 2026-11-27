import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { JobStatus } from '../../../api/generated/api-client';

/**
 * The **…** menu of the Job screen (Design Note 3.5-T2b, decision 3; `layouts/job-status/job_active_menu_360.png`,
 * `job_canceled_menu_360.png`): a compact sheet titled with the Job description. Active: **Cancel job** and
 * **Back to job**; Canceled: **Move to Active** and **Back to job**. A Completed Job has no **…**, so the page never
 * opens it. **Back to job**, the scrim, Esc, ✕ and a swipe down emit `closed`; the page closes the menu.
 *
 * Stub for 3.5-T2b; 3.5-T2c builds it.
 */
@Component({
  selector: 'app-job-menu',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobMenu {
  readonly description = input.required<string>();
  readonly status = input.required<JobStatus>();
  readonly cancelRequested = output<void>();
  readonly moveToActiveRequested = output<void>();
  readonly closed = output<void>();
}
