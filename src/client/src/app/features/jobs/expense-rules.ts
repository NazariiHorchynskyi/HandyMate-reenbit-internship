/*
 * The Expense field rules of the Add expense sheet (Design Note 6.1-T2, decision 7), mirroring the server's
 * `ExpenseRules` and `OneLineTextValidator`.
 *
 * STUB (6.1-T2 tests): the signatures only; the build gives them their behaviour.
 */

/** The longest Expense name, counted after `cleanExpenseName`, as the server's `ExpenseRules.NameMaxLength`. */
export const EXPENSE_NAME_MAX_LENGTH = 100;

/** The name as it is sent: spaces at the start and end removed and NFC-normalised, as the server's `CleanText`. */
export function cleanExpenseName(value: string): string {
  return value;
}

/**
 * The one error of an Expense name, in the server's order (empty, then a line break, then over 100 characters), or
 * `null` when the name is right.
 */
export function expenseNameError(value: string): string | null {
  void value;
  return null;
}

/** The error of an Amount: empty or 0. The money field itself refuses everything else. */
export function expenseAmountError(amount: number | null): string | null {
  void amount;
  return null;
}

/** `total` + `amount` in whole cents, so no float error shows on screen. */
export function addAmount(total: number, amount: number): number {
  void amount;
  return total;
}
