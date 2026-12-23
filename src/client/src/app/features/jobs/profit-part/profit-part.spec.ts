import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { drawnAsCard, hasDivider, plainLine, text } from '../jobs.testing';
import { ProfitPart } from './profit-part';

/*
 * The Profit part of the Job screen (Design Note 6.3/6.4/6.5-T1, decisions 4, 7 and 8; mockups of Stories 6.4 and 6.5,
 * 11 Dec 2026; BUG-032 and BUG-033, Job screen_Profit block and Job screen_Empty sections, 18 Dec 2026): one of the
 * two hints with no numbers, in the white card of an empty part, or the card of the rows and the result, with "Only you
 * see the profit." as a caption under it, not a row in it.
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

  /** The text line of the part that reads `words`. */
  function lineOf(words: string): HTMLElement {
    const found = [...root().querySelectorAll<HTMLElement>('p')].find(
      (line) => text(line) === words,
    );
    expect(found, words).toBeDefined();
    return found!;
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
  ])('with no Invoice and %s shows only the hint, in a card, with no figures', async (_, job) => {
    await show(job);

    expect(text(root())).toBe(`Profit ${NO_INVOICE}`);
    expect(root().querySelector('.card, dl, app-icon')).toBeNull();
    expect(drawnAsCard(lineOf(NO_INVOICE)), 'a card').toBe(true);
  });

  it('for a Canceled Job shows only the canceled hint, in a card, whatever its Invoice and expenses', async () => {
    await show({
      status: JobStatus.Canceled,
      invoice: { ...INVOICE, status: InvoiceStatus.Canceled },
      expensesTotal: 75,
    });

    expect(text(root())).toBe(`Profit ${CANCELED}`);
    expect(root().querySelector('.card, dl, app-icon')).toBeNull();
    expect(drawnAsCard(lineOf(CANCELED)), 'a card').toBe(true);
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

  it('styles every figure as a row, and only the Profit as the result', async () => {
    await show({ invoice: INVOICE, expensesTotal: 75 });

    for (const words of ['Invoice (before tax)', 'Expenses']) {
      expect(rowOf(words).classList, words).toContain('row');
      expect(rowOf(words).classList, words).not.toContain('result');
    }
    expect(rowOf('Profit').classList).toContain('row');
    expect(rowOf('Profit').classList).toContain('result');
  });

  it('shows "Only you see the profit." under the card of figures, not in it', async () => {
    await show({ invoice: INVOICE, expensesTotal: 75 });

    const card = root().querySelector('dl')!.parentElement!;
    const caption = lineOf('Only you see the profit.');
    const line = caption.closest('app-lock-line')!;
    expect(line, 'the shared lock line').not.toBeNull();
    expect(card.contains(line), 'not in the card').toBe(false);
    expect(card.nextElementSibling, 'right after the card').toBe(line);
    expect(plainLine(caption), 'no padding and no border').toBe(true);
    expect(getComputedStyle(line).marginTop, 'a gap under the card').not.toMatch(/^(0(px)?)?$/);
  });

  // BUG-032: a divider between the rows and none under the last one, so it never doubles the card's border.
  it.each([
    ['Profit', 75],
    ['Loss', 200],
  ])(
    'draws a divider between the rows and none under the %s row',
    async (result, expensesTotal) => {
      await show({ invoice: INVOICE, expensesTotal });

      expect(hasDivider(rowOf('Invoice (before tax)'), 'top'), 'over the first row').toBe(false);
      expect(hasDivider(rowOf('Expenses'), 'top'), 'between the rows').toBe(true);
      expect(hasDivider(rowOf(result), 'top'), `over ${result}`).toBe(true);
      for (const words of ['Invoice (before tax)', 'Expenses', result]) {
        expect(hasDivider(rowOf(words), 'bottom'), `under ${words}`).toBe(false);
      }
    },
  );

  it('hides the lock from a screen reader', async () => {
    await show({ invoice: INVOICE });

    const lock = root().querySelector('app-icon');
    expect(lock, 'the lock').not.toBeNull();
    expect(lock!.getAttribute('aria-hidden')).toBe('true');
    expect(text(lock!.closest('app-lock-line')!)).toBe('Only you see the profit.');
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
