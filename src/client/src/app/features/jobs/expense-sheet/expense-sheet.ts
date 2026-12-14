import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ExpenseResponse } from '../../../api/generated/api-client';

/**
 * The Add expense sheet over the Job screen (Design Note 6.1-T2; layouts `layouts/add-expense/`). It sends the
 * Expense itself through `JobService.addExpense`; the Job screen puts the answer into the Job.
 *
 * STUB (6.1-T2 tests): the inputs, outputs and `requestClose` only; the build draws and saves.
 */
@Component({
  selector: 'app-expense-sheet',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseSheet {
  /** The Job the Expense is added to. */
  readonly jobId = input.required<string>();

  /** The Expense was saved: the server's answer. The Job screen closes the sheet and adds the row. */
  readonly saved = output<ExpenseResponse>();
  /** Closed with nothing saved (Cancel, ✕, Esc, Back or Discard). */
  readonly closed = output<void>();
  /** The Job must be read again: Reload of the amber banner, a `404` or `expense.too_many`. */
  readonly reloadRequested = output<void>();

  /** Browser Back: as ✕. */
  requestClose(): void {
    // Stub: the build closes or asks "Discard changes?".
  }
}
