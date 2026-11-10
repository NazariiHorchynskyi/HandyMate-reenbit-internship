const MINUS_SIGN = '−';
const ZERO_CURRENCY = '$0.00';

const currencyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** `$1,234.50`, `−$45.00`. */
export function formatCurrency(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`Invalid amount: ${amount}`);
  }
  const formatted = currencyFormat.format(Math.abs(amount));
  return amount < 0 && formatted !== ZERO_CURRENCY ? `${MINUS_SIGN}${formatted}` : formatted;
}
