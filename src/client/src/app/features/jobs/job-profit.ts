import { JobResponse, JobStatus } from '../../api/generated/api-client';
import { subtractAmount } from './expense-rules';

/*
 * The Job Profit (Design Note 6.3/6.4/6.5-T1, decision 4): what the Job made after its expenses, worked out from the
 * Job on screen. The server never sends it.
 */

/** What the Job made, or lost; `amount` keeps its sign, so `formatCurrency` gives "−$20.00" for a loss. */
export interface JobProfit {
  readonly kind: 'profit' | 'loss';
  readonly amount: number;
}

/** What the Profit part shows: one of the two hints, or the numbers. */
export type ProfitView =
  | { readonly kind: 'canceled' }
  | { readonly kind: 'noInvoice' }
  | {
      readonly kind: 'invoiced';
      /** The Invoice without the sales tax. */
      readonly invoiced: number;
      /** The Total of the expenses. */
      readonly expenses: number;
      readonly result: JobProfit;
    };

/**
 * The Invoice without the sales tax minus the expenses, in whole cents. It is a loss only when the expenses are bigger:
 * exactly $0.00 is a profit.
 */
export function jobProfit(invoiceSubtotal: number, expensesTotal: number): JobProfit {
  const amount = subtractAmount(invoiceSubtotal, expensesTotal);
  return { kind: amount < 0 ? 'loss' : 'profit', amount };
}

/**
 * What the Profit part shows for `job`. Canceled is checked first, so a Canceled Invoice never shows numbers; then the
 * Invoice, in any status. An Estimate never counts.
 */
export function profitView(
  job: Pick<JobResponse, 'status' | 'invoice' | 'expensesTotal'>,
): ProfitView {
  if (job.status === JobStatus.Canceled) {
    return { kind: 'canceled' };
  }
  if (!job.invoice) {
    return { kind: 'noInvoice' };
  }
  return {
    kind: 'invoiced',
    invoiced: job.invoice.subtotal,
    expenses: job.expensesTotal,
    result: jobProfit(job.invoice.subtotal, job.expensesTotal),
  };
}
