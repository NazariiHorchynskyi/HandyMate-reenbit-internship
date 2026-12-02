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

/**
 * Subtotal, tax and Total of the Line items in whole cents, by the rule of 4.3-T1 (Design Note 4.3-T2 tests, section
 * 4.1): Subtotal = Σ unit price × quantity; tax = `rate` % of the Taxable items, rounded half-up to the cent, or none
 * with no Taxable item or a rate of 0; Total = Subtotal + tax.
 *
 * Stub until the build (4.3-T2, step 3).
 */
export function estimateTotals(
  items: readonly EstimateMoneyItem[],
  rate: number | null | undefined,
): EstimateAmounts {
  void items;
  void rate;
  return { subtotal: 0, tax: null, total: 0 };
}
