import { CreateEstimateItemRequest } from '../../api/generated/api-client';

/** The Provider's tax settings an Estimate is worked out with: the name (none when not set) and the rate in percent. */
export interface EstimateTaxSettings {
  readonly name?: string;
  /** In percent, e.g. 8.25; 0 when there is no tax. */
  readonly rate: number;
}

/** What `estimateTotals` reads of a Line item. */
export type EstimateMoneyItem = Pick<
  CreateEstimateItemRequest,
  'unitPrice' | 'quantity' | 'taxable'
>;

/** Subtotal, tax and Total of an Estimate, in whole cents. */
export interface EstimateAmounts {
  readonly subtotal: number;
  /** `null` when there is no tax: no Taxable item, or a rate of 0. */
  readonly tax: number | null;
  readonly total: number;
}

/** Thousandths of a percent in one percent: the rate has at most 3 decimals (`TaxRules.RateMaxDecimalPlaces`). */
const RATE_SCALE = 1000;

/** Cents × thousandths of a percent in one cent: 100 (percent) × `RATE_SCALE`. */
const TAX_DIVISOR = 100n * BigInt(RATE_SCALE);

/** A unit price in whole cents (at most 2 decimals, so rounding only drops the float's noise). */
function centsOf(unitPrice: number | undefined): number {
  return Math.round((unitPrice ?? 0) * 100);
}

/** Σ unit price × quantity of `items`, in whole cents. */
function sumCents(items: readonly EstimateMoneyItem[]): number {
  return items.reduce((cents, item) => cents + centsOf(item.unitPrice) * (item.quantity ?? 1), 0);
}

/**
 * Subtotal, tax and Total of the Line items in whole cents, by the rule of 4.3-T1 (Design Note 4.3-T2 build, decision
 * 1): Subtotal = Σ unit price × quantity; tax = `rate` % of the Taxable items, rounded half-up to the cent, or none
 * with no Taxable item or a rate of 0; Total = Subtotal + tax.
 *
 * The same exact arithmetic as the server's `EstimateRules.CalculateTax` (`decimal`, `MidpointRounding.AwayFromZero`):
 * the taxable cents × the rate in thousandths of a percent, in `BigInt`, then ÷ 100,000 rounded half-up, so 0.825
 * rounds to 0.83 where floats would round it down.
 */
export function estimateTotals(
  items: readonly EstimateMoneyItem[],
  rate: number | null | undefined,
): EstimateAmounts {
  const subtotal = sumCents(items);
  const taxableItems = items.filter((item) => item.taxable);
  const rateMilli = Math.round((rate ?? 0) * RATE_SCALE);
  if (taxableItems.length === 0 || rateMilli <= 0) {
    return { subtotal, tax: null, total: subtotal };
  }
  const product = BigInt(sumCents(taxableItems)) * BigInt(rateMilli);
  const tax = Number((2n * product + TAX_DIVISOR) / (2n * TAX_DIVISOR));
  return { subtotal, tax, total: subtotal + tax };
}

/**
 * A rate in percent as the Provider reads it, to 3 decimals (as `estimateTotals` reads it) without extra zeros: 8.250 →
 * "8.25", 8.000 → "8".
 */
export function formatRate(rate: number): string {
  return String(Number(rate.toFixed(3)));
}
