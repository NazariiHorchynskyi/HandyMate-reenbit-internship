import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ExpenseResponse } from '../../../api/generated/api-client';
import { formatCurrency } from '../../../shared/formatting/formatting';

/**
 * The Expenses part of the Job screen, after the Invoice part, in every Job status (Design Note 6.1-T2; layouts
 * `layouts/add-expense/` job_no_expenses_360, job_with_expenses_360 and job_with_expenses_large_text_360):
 * - the grey heading "Expenses", as the other parts;
 * - no expenses: "No expenses yet." as grey text with no card, as "No invoice yet." in the Invoice part;
 * - with expenses: one card with a row per expense (the name on the left, the amount on the right, in the order given)
 *   and the Total row in bold, the Total as the server sent it, never worked out again here;
 * - **Add expense** under the card or the text, a text link on the left as **Add visit**; it emits `add`.
 *
 * A row wraps, so at large text the amount goes under the name, on the right. The rows have no button: edit and delete
 * are Story 6.2, the fold, the › and the limit of 20 are Story 6.3.
 */
@Component({
  selector: 'app-expenses-part',
  templateUrl: './expenses-part.html',
  styleUrl: './expenses-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpensesPart {
  /** The Job's expenses, in the order they were added. */
  readonly expenses = input<readonly ExpenseResponse[]>([]);
  /** The Job's `expensesTotal`, in USD. */
  readonly total = input(0);

  /** A row was tapped: the Expense to edit (Design Note 6.2-T2). */
  readonly opened = output<ExpenseResponse>();
  /** Add expense was tapped. */
  readonly add = output<void>();

  private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('addButton');

  /** Each expense with its amount as "$1,240.00". */
  protected readonly rows = computed(() =>
    this.expenses().map((expense) => ({
      id: expense.id,
      name: expense.name,
      amount: formatCurrency(expense.amount),
    })),
  );
  protected readonly totalText = computed(() => formatCurrency(this.total()));

  /** Puts the focus on the row of the Expense `id`. Stub (Design Note 6.2-T2). */
  focusRow(id: string): void {
    throw new Error(`Not implemented: ${id}`);
  }

  /** Puts the focus on Add expense. */
  focus(): void {
    this.addButton().nativeElement.focus();
  }
}
