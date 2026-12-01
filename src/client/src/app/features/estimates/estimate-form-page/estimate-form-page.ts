import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The new Estimate form at `/jobs/:jobId/estimates/new` (Story 4.1; layouts in `layouts/estimate-form/`): a full
 * screen over the Job with "‹ Job" and "New estimate", the Estimate sheet filled from the Job and the Company profile,
 * and Cancel and Save fixed at the bottom.
 *
 * A stub until the build (4.1-T2, step 3): it draws nothing, so its tests fail.
 */
@Component({
  selector: 'app-estimate-form-page',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateFormPage {}
