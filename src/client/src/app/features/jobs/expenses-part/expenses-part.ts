import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { ExpenseResponse } from '../../../api/generated/api-client';
import { formatCurrency } from '../../../shared/formatting/formatting';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * The Expenses part of the Job screen, after the Invoice part, in every Job status (Design Note 6.1-T2; layouts
 * `layouts/add-expense/` job_no_expenses_360, job_with_expenses_360 and job_with_expenses_large_text_360):
 * - the grey heading "Expenses", as the other parts;
 * - no expenses: "No expenses yet." as grey text with no card, as "No invoice yet." in the Invoice part;
 * - with expenses: one card with a row per expense (the name on the left, the amount on the right, in the order given)
 *   and the Total row in bold, the Total as the server sent it, never worked out again here;
 * - **Add expense** under the card or the text, a text link on the left as **Add visit**; it emits `add`.
 *
 * A row wraps, so at large text the amount goes under the name, on the right. Each expense row is one button with › that
 * emits `opened` with the Expense (Design Note 6.2-T2; layout `job_expense_rows`); the Total row has none and its
 * amount lines up with the rows' amounts. The fold and the limit of 20 are Story 6.3.
 */
@Component({
  selector: 'app-expenses-part',
  imports: [Icon],
  templateUrl: './expenses-part.html',
  styleUrl: './expenses-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpensesPart {
  /** The Job's expenses, in the order they were added. */
  readonly expenses = input<readonly ExpenseResponse[]>([]);
  /** The Job's `expensesTotal`, in USD. */
  readonly total = input(0);
  /** The whole list shows ("Show fewer"), not only the 3 newest expenses. Stub (Design Note 6.3/6.4/6.5-T1). */
  readonly expanded = input(false);

  /** "Show all N expenses" or "Show fewer" was tapped. Stub (Design Note 6.3/6.4/6.5-T1). */
  readonly toggled = output<void>();
  /** A row was tapped: the Expense to edit (Design Note 6.2-T2). */
  readonly opened = output<ExpenseResponse>();
  /** Add expense was tapped. */
  readonly add = output<void>();

  private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('addButton');
  private readonly rowButtons = viewChildren<ElementRef<HTMLButtonElement>>('rowButton');

  /** Each expense with its amount as "$1,240.00". */
  protected readonly rows = computed(() =>
    this.expenses().map((expense) => ({
      id: expense.id,
      expense,
      name: expense.name,
      amount: formatCurrency(expense.amount),
    })),
  );
  protected readonly totalText = computed(() => formatCurrency(this.total()));

  /** Puts the focus on the row of the Expense `id`; nothing moves when there is none. */
  focusRow(id: string): void {
    this.rowButtons()
      .find((button) => button.nativeElement.dataset['expenseId'] === id)
      ?.nativeElement.focus();
  }

  /** Puts the focus on Add expense. */
  focus(): void {
    this.addButton().nativeElement.focus();
  }
}
