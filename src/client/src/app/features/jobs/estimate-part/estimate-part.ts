import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { EstimateSummaryResponse } from '../../../api/generated/api-client';
import { estimateStatusLook } from '../../../shared/estimates/estimate-statuses';
import { formatCurrency, formatDate } from '../../../shared/formatting/formatting';
import { Icon } from '../../../shared/ui/icon/icon';
import { StatusChip, StatusFamily } from '../../../shared/ui/status-chip/status-chip';

/** What the Estimate's row shows. */
interface EstimateRowView {
  readonly number: string;
  readonly created: string;
  readonly total: string;
  readonly word: string;
  readonly family: StatusFamily;
  readonly label: string;
}

/**
 * The Estimate part of the Job screen, after Visits (Design Note 4.1-T2 build, decision 6; layouts `job_no_estimate`
 * and `job_with_estimate`): the heading "Estimate", then "No estimate yet." with **Add estimate** (only when `canAdd`:
 * an Active Job), or the Estimate's row as one button: "Estimate E-0001" in bold and "Created MM/DD/YYYY" on the left,
 * the Total over the status chip on the right, then ›. The row opens the Estimate (`opened`). With `invoiced` and no
 * Estimate (the Job has an Invoice, Design Note 5.2-T2; layout `layouts/invoice-form/job_invoice_no_estimate`) it
 * says "No estimate." with no button.
 */
@Component({
  selector: 'app-estimate-part',
  imports: [Icon, StatusChip],
  templateUrl: './estimate-part.html',
  styleUrl: './estimate-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatePart {
  /** The Job's Estimate; `undefined` when it has none. */
  readonly estimate = input<EstimateSummaryResponse | undefined>(undefined);
  /** Add estimate shows: only on an Active Job. */
  readonly canAdd = input(false);
  /** The Job has an Invoice: with no Estimate, "No estimate." and no Add estimate. */
  readonly invoiced = input(false);

  /** Add estimate was tapped. */
  readonly add = output<void>();
  /** The Estimate's row was tapped. */
  readonly opened = output<void>();

  protected readonly row = computed<EstimateRowView | null>(() => {
    const estimate = this.estimate();
    if (!estimate) {
      return null;
    }
    const look = estimateStatusLook(estimate.status);
    const number = `Estimate ${estimate.number}`;
    const created = `Created ${formatDate(estimate.createdOn)}`;
    const total = formatCurrency(estimate.total);
    return {
      number,
      created,
      total,
      word: look.word,
      family: look.family,
      label: `${number}, ${created}, ${total}, ${look.word}`,
    };
  });
}
