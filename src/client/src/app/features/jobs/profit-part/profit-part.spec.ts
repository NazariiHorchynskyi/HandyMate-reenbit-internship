import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { text } from '../jobs.testing';
import { ProfitPart } from './profit-part';

/*
 * The Profit part of the Job screen (Design Note 6.3/6.4/6.5-T1, decisions 4, 7 and 8; mockups of Stories 6.4 and 6.5,
 * 11 Dec 2026): one of the two grey hints with no numbers, or the rows, the result and "Only you see the profit.".
 */

type ProfitJob = Pick<JobResponse, 'status' | 'invoice' | 'expensesTotal'>;

const NO_INVOICE = 'The profit shows once this job has an invoice.';
const CANCELED = "Profit isn't counted for a canceled job.";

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

describe('ProfitPart', () => {
  let fixture: ComponentFixture<ProfitPart>;

  async function show(job: Partial<ProfitJob>): Promise<void> {
    fixture = TestBed.createComponent(ProfitPart);
    fixture.componentRef.setInput('job', {
      status: JobStatus.Active,
      invoice: undefined,
      expensesTotal: 0,
      ...job,
    });
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** The row (the word and its amount) whose word is `words`, e.g. "Profit". */
  function rowOf(words: string): HTMLElement {
    const word = [...root().querySelectorAll<HTMLElement>('dt')].find(
      (candidate) => text(candidate) === words,
    );
    expect(word, words).toBeDefined();
    return word!.parentElement!;
  }

  it('has the heading "Profit"', async () => {
    await show({});

    expect([...root().querySelectorAll('h2')].map((heading) => text(heading))).toEqual(['Profit']);
  });

  it.each([
    ['nothing', {}],
    ['only expenses', { expensesTotal: 75 }],
  ])('with no Invoice and %s shows only the hint, with no card', async (_, job) => {
    await show(job);

    expect(text(root())).toBe(`Profit ${NO_INVOICE}`);
    expect(root().querySelector('.card, dl, app-icon')).toBeNull();
  });

  it('for a Canceled Job shows only the canceled hint, with no card, whatever its Invoice and expenses', async () => {
    await show({
      status: JobStatus.Canceled,
      invoice: { ...INVOICE, status: InvoiceStatus.Canceled },
      expensesTotal: 75,
    });

    expect(text(root())).toBe(`Profit ${CANCELED}`);
    expect(root().querySelector('.card, dl, app-icon')).toBeNull();
  });

  it('with an Invoice shows it before tax, the expenses, the Profit in green and who sees it', async () => {
    await show({ invoice: INVOICE, expensesTotal: 75 });

    expect(text(root())).toBe(
      'Profit Invoice (before tax) $180.00 Expenses $75.00 Profit $105.00 Only you see the profit.',
    );
    expect(text(rowOf('Profit'))).toBe('Profit $105.00');
    expect(rowOf('Profit').classList).toContain('profit');
    expect(rowOf('Profit').classList).not.toContain('loss');
  });

  it.each([
    ['no expenses: the whole Invoice before tax', 0, 'Expenses $0.00 Profit $180.00'],
    ['expenses as big as the Invoice', 180, 'Expenses $180.00 Profit $0.00'],
  ])('with %s', async (_, expensesTotal, shown) => {
    await show({ invoice: INVOICE, expensesTotal });

    expect(text(root())).toContain(shown);
    expect(rowOf('Profit').classList).toContain('profit');
  });

  it('with expenses bigger than the Invoice shows the Loss with the minus sign, in red', async () => {
    await show({ invoice: INVOICE, expensesTotal: 200 });

    expect(text(rowOf('Loss'))).toBe('Loss −$20.00');
    expect(rowOf('Loss').classList).toContain('loss');
    expect(rowOf('Loss').classList).not.toContain('profit');
    expect(text(root())).not.toContain('Profit $');
  });

  it('draws the rows as the expense rows and the result a step larger, as the mockups', async () => {
    await show({ invoice: INVOICE, expensesTotal: 75 });

    const fontSize = (words: string) => getComputedStyle(rowOf(words)).fontSize;
    expect(fontSize('Invoice (before tax)')).toBe('var(--typography-body-font-size)');
    expect(fontSize('Expenses')).toBe('var(--typography-body-font-size)');
    expect(fontSize('Profit')).toContain('--typography-title-font-size');
  });

  it('hides the lock from a screen reader', async () => {
    await show({ invoice: INVOICE });

    const lock = root().querySelector('app-icon');
    expect(lock, 'the lock').not.toBeNull();
    expect(lock!.getAttribute('aria-hidden')).toBe('true');
    expect(text(lock!.parentElement!)).toBe('Only you see the profit.');
  });

  it('follows the Job it is given', async () => {
    await show({ invoice: INVOICE, expensesTotal: 75 });

    fixture.componentRef.setInput('job', {
      status: JobStatus.Active,
      invoice: INVOICE,
      expensesTotal: 80.5,
    });
    await fixture.whenStable();

    expect(text(rowOf('Profit'))).toBe('Profit $99.50');
  });
});
