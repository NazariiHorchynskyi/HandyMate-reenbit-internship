import {
  EstimateStatus,
  EstimateSummaryResponse,
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobStatus,
} from '../../api/generated/api-client';
import { jobProfit, profitView } from './job-profit';

/* The Job Profit worked out on the client (Design Note 6.3/6.4/6.5-T1, decision 4). */

const ESTIMATE: EstimateSummaryResponse = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Approved,
  createdOn: '2026-11-20',
  total: 187.43,
  version: 1,
};

/** $180.00 before tax, $187.43 with it. */
function invoice(status: InvoiceStatus): InvoiceSummaryResponse {
  return {
    id: 'i-1',
    number: 'I-0001',
    status,
    createdOn: '2026-11-21',
    subtotal: 180,
    total: 187.43,
    version: 0,
  };
}

describe('jobProfit', () => {
  it.each([
    [180, 75, { kind: 'profit', amount: 105 }],
    [180, 0, { kind: 'profit', amount: 180 }],
    [75, 75, { kind: 'profit', amount: 0 }],
    [180, 200, { kind: 'loss', amount: -20 }],
    [0, 0.01, { kind: 'loss', amount: -0.01 }],
  ])('%d before tax and %d of expenses', (subtotal, expenses, result) => {
    expect(jobProfit(subtotal, expenses)).toEqual(result);
  });

  it('is exact to the cent, with no float error', () => {
    expect(jobProfit(0.3, 0.1)).toEqual({ kind: 'profit', amount: 0.2 });
    expect(jobProfit(1.1, 1.1)).toEqual({ kind: 'profit', amount: 0 });
    // 0.1 + 0.2 is 0.30000000000000004: still $0.00, not a loss.
    expect(jobProfit(0.3, 0.1 + 0.2)).toEqual({ kind: 'profit', amount: 0 });
  });
});

describe('profitView', () => {
  it.each([
    ['nothing', { estimate: undefined, expensesTotal: 0 }],
    ['only expenses', { estimate: undefined, expensesTotal: 75 }],
    ['only an Estimate', { estimate: ESTIMATE, expensesTotal: 0 }],
    ['an Estimate and expenses', { estimate: ESTIMATE, expensesTotal: 75 }],
  ])('is noInvoice for a Job with %s', (_, rest) => {
    expect(profitView({ status: JobStatus.Active, invoice: undefined, ...rest })).toEqual({
      kind: 'noInvoice',
    });
  });

  it('is noInvoice for the null the server sends', () => {
    const job = { status: JobStatus.Active, invoice: null as unknown as undefined };
    expect(profitView({ ...job, expensesTotal: 0 })).toEqual({ kind: 'noInvoice' });
  });

  it.each([
    [InvoiceStatus.Pending, JobStatus.Active],
    [InvoiceStatus.Rejected, JobStatus.Active],
    [InvoiceStatus.Paid, JobStatus.Completed],
  ])('counts a %s Invoice without its tax', (invoiceStatus, status) => {
    expect(profitView({ status, invoice: invoice(invoiceStatus), expensesTotal: 75 })).toEqual({
      kind: 'invoiced',
      invoiced: 180,
      expenses: 75,
      result: { kind: 'profit', amount: 105 },
    });
  });

  it.each([
    ['with a Canceled Invoice', invoice(InvoiceStatus.Canceled)],
    ['with a Paid Invoice', invoice(InvoiceStatus.Paid)],
    ['with no Invoice', undefined],
  ])('is canceled for a Canceled Job %s', (_, its) => {
    for (const expensesTotal of [0, 75]) {
      expect(profitView({ status: JobStatus.Canceled, invoice: its, expensesTotal })).toEqual({
        kind: 'canceled',
      });
    }
  });
});
