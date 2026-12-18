import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';

/*
 * The Expense field rules of the New expense sheet (Design Note 6.1-T2, decision 7), mirroring the server's
 * `ExpenseRules` and `OneLineTextValidator`: one error at a time, in the server's order.
 */

/** The longest Expense name, counted after `cleanExpenseName`, as the server's `ExpenseRules.NameMaxLength`. */
export const EXPENSE_NAME_MAX_LENGTH = 100;

/** At most this many Expenses on a Job, as the server's `ExpenseRules.MaxExpenses`: Add expense goes away after the last. */
export const MAX_EXPENSES = 20;

// CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029), as `JobRules.IsSingleLine`.
const LINE_BREAK = /[\r\n\u{85}\u{2028}\u{2029}]/u;

// Close to what .NET's `string.Trim()` removes at the ends: the JavaScript white space and line ends, plus U+0085
// (next line), which `String.prototype.trim` keeps. One difference: `\s` also removes U+FEFF, which .NET keeps.
const OUTER_SPACE = /^[\s\u{85}]+|[\s\u{85}]+$/gu;

/** The name as it is sent: spaces at the start and end removed and NFC-normalised, as the server's `CleanText`. */
export function cleanExpenseName(value: string): string {
  return value.replace(OUTER_SPACE, '').normalize('NFC');
}

/**
 * The one error of an Expense name, in the server's order (empty, then a line break, then over 100 characters), or
 * `null` when the name is right.
 */
export function expenseNameError(value: string): string | null {
  const name = cleanExpenseName(value);
  if (name.length === 0) {
    return errorMessageFor(ApiProblemDetailsCode.Expense_name_required);
  }
  if (LINE_BREAK.test(name)) {
    return errorMessageFor(ApiProblemDetailsCode.Expense_name_one_line);
  }
  return name.length > EXPENSE_NAME_MAX_LENGTH
    ? errorMessageFor(ApiProblemDetailsCode.Expense_name_too_long)
    : null;
}

/** The error of an Amount: empty or 0. The money field itself refuses everything else. */
export function expenseAmountError(amount: number | null): string | null {
  return amount === null || amount <= 0
    ? errorMessageFor(ApiProblemDetailsCode.Expense_amount_out_of_range)
    : null;
}

/** `total` + `amount` in whole cents, so no float error shows on screen. */
export function addAmount(total: number, amount: number): number {
  return (Math.round(total * 100) + Math.round(amount * 100)) / 100;
}

/** `total` - `amount` in whole cents, as `addAmount`. */
export function subtractAmount(total: number, amount: number): number {
  return (Math.round(total * 100) - Math.round(amount * 100)) / 100;
}

/**
 * The typed name (cleaned) and amount equal the saved Expense's, the amount in whole cents: nothing to save. A cleared
 * amount (`null`) is a change.
 */
export function sameExpense(
  name: string,
  amount: number | null,
  saved: { readonly name: string; readonly amount: number },
): boolean {
  return (
    cleanExpenseName(name) === saved.name &&
    amount !== null &&
    Math.round(amount * 100) === Math.round(saved.amount * 100)
  );
}
