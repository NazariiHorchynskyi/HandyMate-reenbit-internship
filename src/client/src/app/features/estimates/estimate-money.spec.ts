import { EstimateMoneyItem, estimateTotals, formatRate } from './estimate-money';

/*
 * `estimateTotals` (Design Note 4.3-T2 tests, section 4.1): Subtotal, tax and Total in whole cents, by the rule of
 * 4.3-T1 (`EstimateRules.CalculateTax`: half-up to the cent, on the Taxable items only).
 *
 * Red by design until the build (4.3-T2, step 3).
 */

function taxable(unitPrice: number, quantity = 1): EstimateMoneyItem {
  return { unitPrice, quantity, taxable: true };
}

function notTaxable(unitPrice: number, quantity = 1): EstimateMoneyItem {
  return { unitPrice, quantity, taxable: false };
}

describe('estimateTotals', () => {
  it.each([
    // The card's cases, the same as 4.3-T1.
    { sum: 90, rate: 8.25, tax: 743, exact: '7.425 rounds up' },
    { sum: 10, rate: 8.25, tax: 83, exact: '0.825 rounds up' },
    { sum: 1, rate: 0.5, tax: 1, exact: '0.005 rounds up' },
    { sum: 0.06, rate: 8.25, tax: 0, exact: '0.00495 rounds down' },
    // More of 4.3-T1's server cases.
    { sum: 90, rate: 8.875, tax: 799, exact: '7.9875 rounds up' },
    { sum: 0.05, rate: 10, tax: 1, exact: '0.005 rounds up, not to even' },
    { sum: 0.5, rate: 1.001, tax: 1, exact: '0.005005 rounds up' },
  ])('$rate% of $sum dollars is $tax cents of tax ($exact)', ({ sum, rate, tax }) => {
    const sumCents = Math.round(sum * 100);

    expect(estimateTotals([taxable(sum)], rate)).toEqual({
      subtotal: sumCents,
      tax,
      total: sumCents + tax,
    });
  });

  it('works out Subtotal, tax and Total in whole cents with quantities: 3 × $12.35 and 2 × $90.00 taxable at 8.25%', () => {
    expect(estimateTotals([notTaxable(12.35, 3), taxable(90, 2)], 8.25)).toEqual({
      subtotal: 21705,
      tax: 1485,
      total: 23190,
    });
  });

  it('gives no tax with no Taxable item, even with a rate, and Total = Subtotal; 0 for no items', () => {
    expect(estimateTotals([notTaxable(65), notTaxable(120)], 8.25)).toEqual({
      subtotal: 18500,
      tax: null,
      total: 18500,
    });
    expect(estimateTotals([], 8.25)).toEqual({ subtotal: 0, tax: null, total: 0 });
  });

  it('gives no tax with a Taxable item and the rate 0, and Total = Subtotal', () => {
    expect(estimateTotals([notTaxable(65), taxable(90)], 0)).toEqual({
      subtotal: 15500,
      tax: null,
      total: 15500,
    });
  });
});

describe('formatRate', () => {
  it.each([
    { rate: 8.25, shown: '8.25' },
    { rate: 8, shown: '8' },
    { rate: 0.001, shown: '0.001' },
    { rate: 7.125, shown: '7.125' },
    { rate: 8.250000000001, shown: '8.25' },
  ])('shows $rate as "$shown"', ({ rate, shown }) => {
    expect(formatRate(rate)).toBe(shown);
  });
});
