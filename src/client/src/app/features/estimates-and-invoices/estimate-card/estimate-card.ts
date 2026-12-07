import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstimateListItemResponse } from '../../../api/generated/api-client';
import { estimateStatusLook } from '../../../shared/estimates/estimate-statuses';
import { formatCurrency } from '../../../shared/formatting/currency';
import { formatDate } from '../../../shared/formatting/date';
import { returnStateOf } from '../../../shared/history/return-target';
import { Icon } from '../../../shared/ui/icon/icon';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';

/**
 * One Estimate on the Estimates tab (layouts/estimates-list/estimates_tab_360): the Job title, the total, the
 * Customer, the address, "E-0047 · 11/30/2026", the status chip and ›; a tap opens the Estimate screen with
 * "‹ Estimates" back to `returnUrl`.
 *
 * The whole card is one link to `/jobs/{jobId}/estimates/{id}` (Design Note 4.13-T2, decision A). `opened` fires on
 * the tap, before the navigation, so the page can save a search text still waiting for the URL.
 */
@Component({
  selector: 'app-estimate-card',
  imports: [Icon, RouterLink, StatusChip],
  templateUrl: './estimate-card.html',
  styleUrl: './estimate-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateCard {
  readonly estimate = input.required<EstimateListItemResponse>();
  /** Where "‹ Estimates" returns to: the list's URL with its search. */
  readonly returnUrl = input.required<string>();
  /** The card was tapped. */
  readonly opened = output<void>();

  protected readonly link = computed(() => [
    '/jobs',
    this.estimate().jobId,
    'estimates',
    this.estimate().id,
  ]);
  protected readonly state = computed(() =>
    returnStateOf({ label: 'Estimates', url: this.returnUrl() }),
  );
  protected readonly total = computed(() => formatCurrency(this.estimate().total));
  protected readonly date = computed(() => formatDate(this.estimate().createdOn));
  protected readonly status = computed(() => estimateStatusLook(this.estimate().status));
}
