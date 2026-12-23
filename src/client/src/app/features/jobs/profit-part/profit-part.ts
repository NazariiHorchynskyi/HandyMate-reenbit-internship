import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JobResponse } from '../../../api/generated/api-client';
import { formatCurrency } from '../../../shared/formatting/formatting';
import { LockLine } from '../../../shared/ui/lock-line/lock-line';
import { profitView } from '../job-profit';

/**
 * The Profit part of the Job screen, the last one, after the Expenses part (Design Note 6.3/6.4/6.5-T1; mockups of
 * Stories 6.4 and 6.5, 11 Dec 2026; Design Note BUG-032 and BUG-033). It shows what `profitView` says of the Job on
 * screen:
 * - a Canceled Job: only "Profit isn't counted for a canceled job.";
 * - no Invoice: only "The profit shows once this job has an invoice."; both as grey text in the white card of an empty
 *   part, as "No invoice yet." in the Invoice part (DESIGN.md "Empty part (Job screen)");
 * - an Invoice in any status: one card with "Invoice (before tax)", "Expenses" and the result ("Profit $105.00" in green
 *   or "Loss −$20.00" in red), a divider between the rows and none under the result; under the card, not in it, the
 *   caption "Only you see the profit." with the lock, as under the Notes on the Customer card (DESIGN.md "Profit
 *   figure").
 */
@Component({
  selector: 'app-profit-part',
  imports: [LockLine],
  templateUrl: './profit-part.html',
  styleUrl: './profit-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfitPart {
  /** The Job on screen. */
  readonly job = input.required<Pick<JobResponse, 'status' | 'invoice' | 'expensesTotal'>>();

  protected readonly view = computed(() => profitView(this.job()));
  protected readonly money = formatCurrency;
}
