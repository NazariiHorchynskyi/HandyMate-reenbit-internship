import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { CreateEstimateItemRequest } from '../../../api/generated/api-client';

/**
 * The printed form of an Estimate (Design Note 4.1-T2 layouts, decision B): one white sheet with the company block,
 * the number and date, the Job title, the For card, the Items and the totals. The new Estimate form, the Estimate
 * screen and later the Customer's page (4.5) share it.
 *
 * `items` are the Line items on the sheet; the form binds them two-way, and the Item picker of 4.2 writes into them.
 * Until 4.2 the tests set them here.
 *
 * A stub until the build (4.1-T2, step 3): it draws nothing, so the tests that read it fail.
 */
@Component({
  selector: 'app-estimate-sheet',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateSheet {
  readonly items = model<readonly CreateEstimateItemRequest[]>([]);
}
