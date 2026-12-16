import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  EstimateStatus,
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { JobService } from '../job.service';
import { text } from '../jobs.testing';
import { JOB_ID, JobScreen, expense, jobWith, provideJobScreen } from './job-page-expenses.testing';

/*
 * The Profit on the Job screen (Design Note 6.3/6.4/6.5-T1; Stories 6.4 and 6.5): after Expenses, worked out from the
 * Job on screen, so it changes at once after an expense, Cancel job and Move to Active, with no second read.
 */

const JOB_URL = `/jobs/${JOB_ID}`;
const NO_INVOICE = 'Profit The profit shows once this job has an invoice.';
const CANCELED = "Profit Profit isn't counted for a canceled job.";

const FAUCET = expense(1, 60);
const FUEL = expense(2, 15);

/** $180.00 before tax, $187.43 with it. */
const INVOICE: InvoiceSummaryResponse = {
  id: 'i-1',
  number: 'I-0001',
  status: InvoiceStatus.Pending,
  createdOn: '2026-11-21',
  subtotal: 180,
  total: 187.43,
  version: 0,
};

/** The Profit part with the numbers; `result` as "Profit $105.00". */
function numbers(invoiced: string, expensesTotal: string, result: string): string {
  return `Profit Invoice (before tax) ${invoiced} Expenses ${expensesTotal} ${result} Only you see the profit.`;
}

describe('JobPage: Profit', () => {
  let screen: JobScreen;
  const get = vi.fn<JobService['get']>();
  const addExpense = vi.fn<JobService['addExpense']>();
  const updateExpense = vi.fn<JobService['updateExpense']>();
  const deleteExpense = vi.fn<JobService['deleteExpense']>();
  const cancel = vi.fn<JobService['cancel']>();
  const moveToActive = vi.fn<JobService['moveToActive']>();

  beforeEach(async () => {
    for (const call of [get, addExpense, updateExpense, deleteExpense, cancel, moveToActive]) {
      call.mockReset();
    }
    deleteExpense.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: provideJobScreen({
        get,
        addExpense,
        updateExpense,
        deleteExpense,
        cancel,
        moveToActive,
      }),
    });
    screen = await JobScreen.create();
  });

  async function open(job: JobResponse): Promise<void> {
    get.mockReturnValue(of(job));
    await screen.go(JOB_URL);
  }

  function profit(): string {
    return text(screen.part('Profit'));
  }

  it('is the last part, after Expenses', async () => {
    await open(jobWith([FAUCET], { invoice: INVOICE }));

    expect(
      screen.part('Expenses').compareDocumentPosition(screen.part('Profit')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(text(screen.root)).toMatch(/Only you see the profit\.$/);
    expect(text(screen.root)).not.toContain('Expected');
  });

  it.each([
    ['nothing', []],
    ['only expenses', [FAUCET]],
  ])('with no Invoice and %s shows only the hint', async (_, its) => {
    await open(jobWith(its));

    expect(profit()).toBe(NO_INVOICE);
  });

  it('with only an Estimate still shows the hint', async () => {
    await open(
      jobWith([FAUCET], {
        estimate: {
          id: 'e-1',
          number: 'E-0001',
          status: EstimateStatus.Approved,
          createdOn: '2026-11-20',
          total: 187.43,
          version: 1,
        },
      }),
    );

    expect(profit()).toBe(NO_INVOICE);
  });

  it('stays on a Completed Job with a Paid Invoice, and still changes after an add, an edit and a delete', async () => {
    await open(
      jobWith([FAUCET, FUEL], {
        status: JobStatus.Completed,
        paidOn: '2026-11-24',
        canBeDeleted: false,
        invoice: { ...INVOICE, status: InvoiceStatus.Paid },
      }),
    );

    expect(profit()).toBe(numbers('$180.00', '$75.00', 'Profit $105.00'));

    addExpense.mockReturnValue(of(expense(3, 20)));
    await screen.addExpense('Expense 3', '20');
    expect(profit()).toBe(numbers('$180.00', '$95.00', 'Profit $85.00'));

    updateExpense.mockReturnValue(of({ ...FUEL, amount: 25, version: 1 }));
    await screen.changeAmount('Expense 2, $15.00', '25');
    expect(profit()).toBe(numbers('$180.00', '$105.00', 'Profit $75.00'));

    await screen.deleteExpense('Expense 1, $60.00');
    expect(profit()).toBe(numbers('$180.00', '$45.00', 'Profit $135.00'));
  });

  it('changes at once after an add, an edit and a delete, with no second read', async () => {
    await open(jobWith([FAUCET], { invoice: INVOICE }));
    expect(profit()).toBe(numbers('$180.00', '$60.00', 'Profit $120.00'));

    addExpense.mockReturnValue(of(FUEL));
    await screen.addExpense('Expense 2', '15');
    expect(profit()).toBe(numbers('$180.00', '$75.00', 'Profit $105.00'));

    updateExpense.mockReturnValue(of({ ...FUEL, amount: 140, version: 1 }));
    await screen.changeAmount('Expense 2, $15.00', '140');
    expect(profit()).toBe(numbers('$180.00', '$200.00', 'Loss −$20.00'));

    await screen.deleteExpense('Expense 2, $140.00');
    expect(profit()).toBe(numbers('$180.00', '$60.00', 'Profit $120.00'));
    expect(get).toHaveBeenCalledOnce();
  });

  it('on a Canceled Job shows only the canceled hint while its expenses are added, edited and deleted', async () => {
    await open(
      jobWith([FAUCET], {
        status: JobStatus.Canceled,
        canceledOn: '2026-11-25',
        canBeDeleted: false,
        invoice: { ...INVOICE, status: InvoiceStatus.Canceled },
      }),
    );
    expect(profit()).toBe(CANCELED);

    addExpense.mockReturnValue(of(FUEL));
    await screen.addExpense('Expense 2', '15');
    expect(screen.total()).toBe('Total $75.00');

    updateExpense.mockReturnValue(of({ ...FUEL, amount: 20, version: 1 }));
    await screen.changeAmount('Expense 2, $15.00', '20');
    expect(screen.total()).toBe('Total $80.00');

    await screen.deleteExpense('Expense 2, $20.00');
    expect(screen.total()).toBe('Total $60.00');
    expect(profit()).toBe(CANCELED);
  });

  it('goes to the canceled hint after Cancel job and back to the same Profit after Move to Active', async () => {
    const active = jobWith([FAUCET, FUEL], { invoice: INVOICE });
    await open(active);
    cancel.mockReturnValue(
      of({
        ...active,
        status: JobStatus.Canceled,
        canceledOn: '2026-11-25',
        canBeDeleted: false,
        version: 1,
        invoice: { ...INVOICE, status: InvoiceStatus.Canceled, version: 1 },
      }),
    );
    moveToActive.mockReturnValue(
      of({ ...active, version: 2, invoice: { ...INVOICE, version: 2 } }),
    );

    await screen.cancelJob();
    expect(profit()).toBe(CANCELED);

    await screen.moveToActive();
    expect(profit()).toBe(numbers('$180.00', '$75.00', 'Profit $105.00'));
    expect(get).toHaveBeenCalledOnce();
  });

  it('goes to the hint when the Invoice was deleted, and is worked out from a new Invoice', async () => {
    await open(jobWith([FAUCET], { invoice: INVOICE }));
    expect(profit()).toBe(numbers('$180.00', '$60.00', 'Profit $120.00'));

    // The Invoice is deleted on its own screen; coming back opens the Job screen again.
    await screen.go('/customers');
    await open(jobWith([FAUCET]));
    expect(profit()).toBe(NO_INVOICE);

    await screen.go('/customers');
    await open(
      jobWith([FAUCET], {
        invoice: { ...INVOICE, id: 'i-2', number: 'I-0002', subtotal: 205, total: 214.49 },
      }),
    );
    expect(profit()).toBe(numbers('$205.00', '$60.00', 'Profit $145.00'));
  });
});
