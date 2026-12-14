import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ExpenseResponse } from '../../../api/generated/api-client';

/**
 * The Expenses part of the Job screen, after the Invoice part (Design Note 6.1-T2; layouts `layouts/add-expense/`).
 *
 * STUB (6.1-T2 tests): the inputs and outputs only; the build draws the part.
 */
@Component({
  selector: 'app-expenses-part',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpensesPart {
  /** The Job's expenses, in the order they were added. */
  readonly expenses = input<readonly ExpenseResponse[]>([]);
  /** The Job's `expensesTotal`, in USD. */
  readonly total = input(0);

  /** Add expense was tapped. */
  readonly add = output<void>();

  /** Puts the focus on Add expense. */
  focus(): void {
    // Stub: the build moves the focus.
  }
}
