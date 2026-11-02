import { formatCurrency } from './currency';

describe('formatCurrency', () => {
  it.each([
    [1234.5, '$1,234.50'],
    [-45, '−$45.00'],
    [0, '$0.00'],
    [-0, '$0.00'],
    [-0.5, '−$0.50'],
    [-0.001, '$0.00'],
    [0.005, '$0.01'],
    [999999.999, '$1,000,000.00'],
    [1000000, '$1,000,000.00'],
  ])('formats %s as %s', (amount, expected) => {
    expect(formatCurrency(amount)).toBe(expected);
  });

  it('uses a true minus sign, not a hyphen', () => {
    expect(formatCurrency(-1)).not.toContain('-');
  });

  it('throws for non-finite numbers', () => {
    expect(() => formatCurrency(NaN)).toThrow(RangeError);
    expect(() => formatCurrency(Infinity)).toThrow(RangeError);
  });
});
