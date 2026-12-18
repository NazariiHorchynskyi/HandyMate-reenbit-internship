import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExpenseResponse } from '../../../api/generated/api-client';
import { accessibleName, drawnAsCard, text } from '../jobs.testing';
import { ExpensesPart } from './expenses-part';

/*
 * The Expenses part of the Job screen (Design Note 6.1-T2; layouts `job_no_expenses`, `job_with_expenses` and
 * `job_with_expenses_large_text`): the heading "Expenses", then the card "No expenses yet." or a row per expense and
 * the Total row, then Add expense. The fold, the › and the limit of 20 are Story 6.3; the Profit is Story 6.4.
 */

const EXPENSES: ExpenseResponse[] = [
  { id: 'x-1', name: 'Mulch, 12 bags', amount: 60, version: 0 },
  { id: 'x-2', name: 'Fuel', amount: 15, version: 0 },
  { id: 'x-3', name: 'Dumpster rental', amount: 1240, version: 0 },
];

describe('ExpensesPart', () => {
  let fixture: ComponentFixture<ExpensesPart>;
  let added: number;

  async function create(expenses: readonly ExpenseResponse[], total: number): Promise<void> {
    fixture = TestBed.createComponent(ExpensesPart);
    fixture.componentRef.setInput('expenses', expenses);
    fixture.componentRef.setInput('total', total);
    added = 0;
    fixture.componentInstance.add.subscribe(() => added++);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** The buttons named `name`. */
  function buttons(name: string): HTMLButtonElement[] {
    return [...root().querySelectorAll<HTMLButtonElement>('button')].filter(
      (candidate) => accessibleName(candidate) === name,
    );
  }

  function addButton(): HTMLButtonElement {
    const found = buttons('Add expense');
    expect(found, 'one Add expense').toHaveLength(1);
    return found[0];
  }

  /** The rows of the list and the Total row, each as its visible text. */
  function rows(): string[] {
    return [...root().querySelectorAll('li, .total')].map((row) => text(row));
  }

  function heading(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('h2, h3, [role="heading"]')].find(
        (candidate) => text(candidate) === 'Expenses',
      ) ?? null
    );
  }

  it('with no expenses shows the heading, "No expenses yet." and Add expense under it', async () => {
    await create([], 0);

    expect(heading()).not.toBeNull();
    expect(text(root())).toBe('Expenses No expenses yet. Add expense');
    expect(rows()).toEqual([]);
    const empty = [...root().querySelectorAll('p')].find(
      (line) => text(line) === 'No expenses yet.',
    );
    expect(empty, '"No expenses yet."').toBeDefined();
    expect(
      empty!.compareDocumentPosition(addButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  // BUG-033: the empty line is a white card, and Add expense is under the card, not in it.
  it('with no expenses draws "No expenses yet." as a card, with Add expense after the card', async () => {
    await create([], 0);
    document.body.appendChild(root());

    try {
      const empty = [...root().querySelectorAll('p')].find(
        (line) => text(line) === 'No expenses yet.',
      );
      expect(empty, '"No expenses yet."').toBeDefined();
      expect(drawnAsCard(empty!), 'a card').toBe(true);
      expect(empty!.contains(addButton())).toBe(false);
    } finally {
      root().remove();
    }
  });

  it('with expenses shows a row per expense in the order given, the amounts as "$1,240.00", then the Total row, then Add expense', async () => {
    await create(EXPENSES, 1315);

    expect(heading()).not.toBeNull();
    expect(rows()).toEqual([
      'Mulch, 12 bags $60.00',
      'Fuel $15.00',
      'Dumpster rental $1,240.00',
      'Total $1,315.00',
    ]);
    expect(text(root())).not.toContain('No expenses yet.');
    const list = root().querySelector('ul, ol');
    expect(list, 'the list of expenses').not.toBeNull();
    expect(
      list!.compareDocumentPosition(addButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows the Total it is given, not one worked out again', async () => {
    await create(EXPENSES, 999.5);

    expect(rows().at(-1)).toBe('Total $999.50');
  });

  it('formats every amount with cents and separators', async () => {
    await create(
      [
        { id: 'x-1', name: 'Washer', amount: 0.5, version: 0 },
        { id: 'x-2', name: 'Truck', amount: 999999.99, version: 0 },
      ],
      1000000.49,
    );

    expect(rows()).toEqual(['Washer $0.50', 'Truck $999,999.99', 'Total $1,000,000.49']);
  });

  it('shows a name as text, whatever characters it has', async () => {
    await create([{ id: 'x-1', name: '<b>Fuel</b> & oil', amount: 15, version: 0 }], 15);

    expect(rows()[0]).toBe('<b>Fuel</b> & oil $15.00');
    expect(root().querySelector('b')).toBeNull();
  });

  it('has a button on each expense row, none on the Total row, and the one Add expense button besides', async () => {
    await create(EXPENSES, 1315);

    const items = [...root().querySelectorAll('li:not(.total)')];
    expect(items.map((item) => item.querySelectorAll('button').length)).toEqual([1, 1, 1]);
    const total = root().querySelector('.total');
    expect(total, 'the Total row').not.toBeNull();
    expect(total!.querySelectorAll('button, a')).toHaveLength(0);
    expect(root().querySelectorAll('button')).toHaveLength(4);
    expect(buttons('Add expense')).toHaveLength(1);
  });

  it('Add expense emits add, with and without expenses', async () => {
    await create([], 0);
    addButton().click();
    expect(added).toBe(1);

    await create(EXPENSES, 1315);
    addButton().click();
    expect(added).toBe(1);
  });

  it('focus() puts the focus on Add expense', async () => {
    await create(EXPENSES, 1315);

    fixture.componentInstance.focus();

    expect(document.activeElement).toBe(addButton());
  });
});
