import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExpenseResponse } from '../../../api/generated/api-client';
import { accessibleName, text } from '../jobs.testing';
import { ExpensesPart } from './expenses-part';

/* The rows of the Expenses part as buttons (Design Note 6.2-T2; layout `job_expense_rows`). */

const EXPENSES: ExpenseResponse[] = [
  { id: 'x-1', name: 'Mulch, 12 bags', amount: 60, version: 0 },
  { id: 'x-2', name: 'Fuel', amount: 15, version: 3 },
];

describe('ExpensesPart rows', () => {
  let fixture: ComponentFixture<ExpensesPart>;
  let opened: ExpenseResponse[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ExpensesPart);
    fixture.componentRef.setInput('expenses', EXPENSES);
    fixture.componentRef.setInput('total', 75);
    opened = [];
    fixture.componentInstance.opened.subscribe((expense) => opened.push(expense));
    fixture.detectChanges();
    await fixture.whenStable();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function rowButtons(): HTMLButtonElement[] {
    return [...root().querySelectorAll<HTMLButtonElement>('li button')];
  }

  it('makes each expense row one button named "name, amount", with ›, and not the Total row', () => {
    expect(rowButtons().map((button) => accessibleName(button))).toEqual([
      'Mulch, 12 bags, $60.00',
      'Fuel, $15.00',
    ]);
    for (const button of rowButtons()) {
      expect(button.querySelector('app-icon')).not.toBeNull();
    }
    const total = [...root().querySelectorAll('li, .total')].at(-1)!;
    expect(text(total)).toBe('Total $75.00');
    expect(total.querySelector('button, app-icon')).toBeNull();
  });

  it('emits opened with the whole Expense when a row is tapped', () => {
    rowButtons()[1].click();
    expect(opened).toEqual([EXPENSES[1]]);

    rowButtons()[0].click();
    expect(opened).toEqual([EXPENSES[1], EXPENSES[0]]);
  });

  it('focusRow puts the focus on the row of that Expense', () => {
    fixture.componentInstance.focusRow('x-2');
    expect(document.activeElement).toBe(rowButtons()[1]);
  });

  it('focusRow of an Expense that is not there moves nothing', () => {
    rowButtons()[0].focus();
    fixture.componentInstance.focusRow('missing');
    expect(document.activeElement).toBe(rowButtons()[0]);
  });
});
