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
import { MAX_EXPENSES } from '../expense-rules';

/** How many expenses, the newest, a folded list shows. */
const FOLDED_ROWS = 3;

/**
 * The Expenses part of the Job screen, after the Invoice part, in every Job status (Design Note 6.1-T2; layouts
 * `layouts/add-expense/` job_no_expenses_360, job_with_expenses_360 and job_with_expenses_large_text_360):
 * - the grey heading "Expenses", as the other parts;
 * - no expenses: "No expenses yet." as grey text in the white card of an empty part, as "No invoice yet." in the
 *   Invoice part (DESIGN.md "Empty part (Job screen)"; Design Note BUG-032 and BUG-033);
 * - with expenses: one card with a row per expense (the name on the left, the amount on the right, in the order given)
 *   and the Total row in bold, under the list and not in it, the Total of all of them as the server sent it, never worked
 *   out again here;
 * - with more than 3 expenses only the 3 newest, then "Show all N expenses ⌄" (`toggled`); with `expanded` all of them,
 *   then "Show fewer ⌃" (Design Note 6.3/6.4/6.5-T1; mockups of Story 6.3). It is one button in both states, so it keeps
 *   the focus; the Job screen keeps the state;
 * - **Add expense** under the card, a text link on the left as **Add visit**; it emits `add`. With
 *   `MAX_EXPENSES` it is not there, with no message.
 *
 * A row wraps, so at large text the amount goes under the name, on the right. Each expense row is one button with › that
 * emits `opened` with the Expense (Design Note 6.2-T2; layout `job_expense_rows`); the Total row has none and its
 * amount lines up with the rows' amounts.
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
  /** The whole list shows, not only the 3 newest expenses. */
  readonly expanded = input(false);

  /** "Show all N expenses" or "Show fewer" was tapped. */
  readonly toggled = output<void>();
  /** A row was tapped: the Expense to edit (Design Note 6.2-T2). */
  readonly opened = output<ExpenseResponse>();
  /** Add expense was tapped. */
  readonly add = output<void>();

  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');
  private readonly toggleButton = viewChild<ElementRef<HTMLButtonElement>>('toggleButton');
  private readonly rowButtons = viewChildren<ElementRef<HTMLButtonElement>>('rowButton');

  /** There are more expenses than the folded list shows. */
  protected readonly canFold = computed(() => this.expenses().length > FOLDED_ROWS);
  protected readonly canAdd = computed(() => this.expenses().length < MAX_EXPENSES);

  /** Each expense on screen with its amount as "$1,240.00": all of them, or the newest when the list is folded. */
  protected readonly rows = computed(() =>
    (this.expanded() ? this.expenses() : this.expenses().slice(-FOLDED_ROWS)).map((expense) => ({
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

  /** Puts the focus on Add expense, or on "Show all" / "Show fewer" when the Job has `MAX_EXPENSES`. */
  focus(): void {
    (this.addButton() ?? this.toggleButton())?.nativeElement.focus();
  }
}
