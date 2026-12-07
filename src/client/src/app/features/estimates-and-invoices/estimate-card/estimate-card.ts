import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EstimateListItemResponse } from '../../../api/generated/api-client';

/**
 * One Estimate on the Estimates tab (layouts/estimates-list/estimates_tab_360): the Job title, the total, the
 * Customer, the address, "E-0047 · 11/30/2026", the status chip and ›; a tap opens the Estimate screen with
 * "‹ Estimates" back to `returnUrl`.
 *
 * Stub (Design Note 4.13-T2, section 4.2): the build draws it.
 */
@Component({
  selector: 'app-estimate-card',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateCard {
  readonly estimate = input.required<EstimateListItemResponse>();
  /** Where "‹ Estimates" returns to: the list's URL with its search. */
  readonly returnUrl = input.required<string>();
  /** The card was tapped. */
  readonly opened = output<void>();
}
