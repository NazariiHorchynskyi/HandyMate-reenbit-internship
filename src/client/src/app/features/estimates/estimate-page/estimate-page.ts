import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The saved Estimate at `/jobs/:jobId/estimates/:id` (Story 4.1; layout `estimate_saved`): read-only, "‹ Job" and
 * "Estimate", the Estimate sheet with the number, Draft and the Created date; opened after Save and from the Job's
 * Estimate row.
 *
 * A stub until the build (4.1-T2, step 3): it draws nothing, so its tests fail.
 */
@Component({
  selector: 'app-estimate-page',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatePage {}
