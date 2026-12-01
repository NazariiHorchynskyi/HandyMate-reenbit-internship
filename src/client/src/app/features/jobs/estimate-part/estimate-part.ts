import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EstimateSummaryResponse } from '../../../api/generated/api-client';

/**
 * The Estimate part of the Job screen, after Visits (Design Note 4.1-T2 layouts, decision C): the heading "Estimate",
 * then "No estimate yet." with **Add estimate** (only when `canAdd`), or the Estimate's row (number, Created date,
 * Subtotal, status chip, ›), which opens it.
 *
 * A stub until the build (4.1-T2, step 3): it draws nothing, so its tests fail.
 */
@Component({
  selector: 'app-estimate-part',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatePart {
  /** The Job's Estimate; `undefined` when it has none. */
  readonly estimate = input<EstimateSummaryResponse | undefined>(undefined);
  /** Add estimate shows: only on an Active Job. */
  readonly canAdd = input(false);

  /** Add estimate was tapped. */
  readonly add = output<void>();
  /** The Estimate's row was tapped. */
  readonly opened = output<void>();
}
