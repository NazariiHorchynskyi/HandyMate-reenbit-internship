import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExpenseResponse } from '../../../api/generated/api-client';
import { MAX_EXPENSES } from '../expense-rules';
import { accessibleName, text } from '../jobs.testing';
import { ExpensesPart } from './expenses-part';

/*
 * The fold and the limit of 20 of the Expenses part (Design Note 6.3/6.4/6.5-T1, decisions 1, 3, 5 and 6; mockups of
 * Story 6.3, 11 Dec 2026). The host keeps the fold state, as the Job screen does.
 */

@Component({
  selector: 'app-expenses-fold-host',
  imports: [ExpensesPart],
  template: `
    <app-expenses-part
      [expenses]="expenses()"
      [total]="total()"
      [expanded]="expanded()"
      (toggled)="expanded.set(!expanded())"
      (opened)="opened.push($event)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly expenses = signal<readonly ExpenseResponse[]>([]);
  readonly total = signal(0);
  readonly expanded = signal(false);
  readonly opened: ExpenseResponse[] = [];
  readonly part = viewChild.required(ExpensesPart);
}

/** The drawn paths of ⌄ and ⌃ (`app-icon` does not show its `name` in the DOM). */
const ARROW_DOWN = 'M6 9l6 6 6-6';
const ARROW_UP = 'M6 15l6-6 6 6';

/** `count` expenses of $5.00: "Expense 1", the oldest, to "Expense N", the newest. */
function expenses(count: number): ExpenseResponse[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `x-${index + 1}`,
    name: `Expense ${index + 1}`,
    amount: 5,
    version: 0,
  }));
}

describe('ExpensesPart: the fold and the limit', () => {
  let fixture: ComponentFixture<Host>;

  async function show(count: number): Promise<void> {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.expenses.set(expenses(count));
    fixture.componentInstance.total.set(count * 5);
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** The names of the expenses on screen, from top to bottom. */
  function shown(): string[] {
    return [...root().querySelectorAll('li .name')].map((name) => text(name));
  }

  function button(name: string | RegExp): HTMLButtonElement | null {
    return (
      [...root().querySelectorAll('button')].find((candidate) => {
        const its = accessibleName(candidate);
        return typeof name === 'string' ? its === name : name.test(its);
      }) ?? null
    );
  }

  function total(): HTMLElement | null {
    return root().querySelector<HTMLElement>('.total');
  }

  it.each([1, 2, 3])('with %d expenses shows every row and no "Show all"', async (count) => {
    await show(count);

    expect(shown()).toEqual(expenses(count).map((expense) => expense.name));
    expect(button(/^Show/)).toBeNull();
    expect(text(total()!)).toBe(`Total $${count * 5}.00`);
    expect(button('Add expense')).not.toBeNull();
  });

  it('with 5 expenses shows the 3 newest in their order, "Show all 5 expenses", and the Total of all 5', async () => {
    await show(5);

    expect(shown()).toEqual(['Expense 3', 'Expense 4', 'Expense 5']);
    expect(text(total()!)).toBe('Total $25.00');
    expect(button('Show all 5 expenses')?.getAttribute('aria-expanded')).toBe('false');
    expect(button('Show fewer')).toBeNull();
  });

  it('opens the whole list in place and folds it again, with the focus on the same button', async () => {
    await show(5);
    const toggle = button('Show all 5 expenses');
    expect(toggle, 'Show all 5 expenses').not.toBeNull();
    const arrow = () => toggle!.querySelector('app-icon path')?.getAttribute('d');
    expect(arrow()).toBe(ARROW_DOWN);
    toggle!.focus();

    toggle!.click();
    await settle();

    expect(shown()).toEqual(expenses(5).map((expense) => expense.name));
    expect(text(total()!)).toBe('Total $25.00');
    expect(accessibleName(toggle!)).toBe('Show fewer');
    expect(toggle!.getAttribute('aria-expanded')).toBe('true');
    expect(arrow()).toBe(ARROW_UP);
    expect(document.activeElement).toBe(toggle);

    toggle!.click();
    await settle();

    expect(shown()).toEqual(['Expense 3', 'Expense 4', 'Expense 5']);
    expect(accessibleName(toggle!)).toBe('Show all 5 expenses');
    expect(toggle!.getAttribute('aria-expanded')).toBe('false');
    expect(arrow()).toBe(ARROW_DOWN);
    expect(document.activeElement).toBe(toggle);
  });

  it('stands between the rows and the Total, with its arrow hidden from a screen reader', async () => {
    await show(5);

    const toggle = button('Show all 5 expenses');
    expect(toggle, 'Show all 5 expenses').not.toBeNull();
    const follows = (a: Node, b: Node) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows([...root().querySelectorAll('li')].at(-1)!, toggle!)).toBe(true);
    expect(follows(toggle!, total()!)).toBe(true);
    expect(toggle!.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([3, 5])(
    'has only expenses in the list, not "Show all" or the Total, with %d of them',
    async (count) => {
      await show(count);

      expect(root().querySelectorAll('li')).toHaveLength(3);
      expect(total()!.closest('ul, ol, li')).toBeNull();
      expect(button(/^Show/)?.closest('ul, ol, li') ?? null).toBeNull();
    },
  );

  it('hides Add expense at 20 with no message, and its rows can still be tapped', async () => {
    await show(MAX_EXPENSES);

    expect(button('Add expense')).toBeNull();
    expect(text(root())).toBe(
      'Expenses Expense 18 $5.00 Expense 19 $5.00 Expense 20 $5.00 Show all 20 expenses Total $100.00',
    );
    button('Expense 20, $5.00')!.click();
    expect(fixture.componentInstance.opened.map((expense) => expense.id)).toEqual(['x-20']);
  });

  it('shows Add expense again when one of the 20 is gone', async () => {
    await show(MAX_EXPENSES);

    fixture.componentInstance.expenses.set(expenses(MAX_EXPENSES - 1));
    await settle();

    expect(button('Add expense')).not.toBeNull();
    expect(button('Show all 19 expenses')).not.toBeNull();
  });

  it('focus() goes to Add expense, and at 20 to "Show all" or "Show fewer"', async () => {
    await show(MAX_EXPENSES - 1);
    fixture.componentInstance.part().focus();
    expect(accessibleName(document.activeElement!)).toBe('Add expense');

    fixture.componentInstance.expenses.set(expenses(MAX_EXPENSES));
    await settle();
    fixture.componentInstance.part().focus();
    expect(accessibleName(document.activeElement!)).toBe('Show all 20 expenses');

    fixture.componentInstance.expanded.set(true);
    await settle();
    (document.activeElement as HTMLElement).blur();
    fixture.componentInstance.part().focus();
    expect(accessibleName(document.activeElement!)).toBe('Show fewer');
  });
});
