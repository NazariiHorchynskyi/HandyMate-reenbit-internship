import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { JobChoice } from '../job-choice';

/** The no-match hint of Choose job (Design Note 4.14-T1, data flow 4). */
export const CHOOSE_JOB_HINT = "Jobs that already have an estimate or an invoice aren't shown.";

/** Choose job: the sheet over the new Estimate form opened from the Estimates list. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
@Component({
  selector: 'app-choose-job',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseJob {
  readonly chosen = output<JobChoice>();
  readonly closed = output<void>();

  /** Back closes it, as ✕ does. */
  requestClose(): void {
    this.closed.emit();
  }
}
