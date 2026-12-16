import { sameExpense, subtractAmount } from './expense-rules';

/* The helpers of the Edit expense sheet (Design Note 6.2-T2): the Total in whole cents, and "nothing changed". */

describe('subtractAmount', () => {
  it('subtracts in whole cents, so no float error shows', () => {
    expect(subtractAmount(75, 15)).toBe(60);
    expect(subtractAmount(0.3, 0.1)).toBe(0.2);
    expect(subtractAmount(1000000.49, 0.5)).toBe(999999.99);
    expect(subtractAmount(15, 15)).toBe(0);
  });
});

describe('sameExpense', () => {
  const saved = { name: 'Fuel', amount: 15 };

  it('is true for the same name and amount', () => {
    expect(sameExpense('Fuel', 15, saved)).toBe(true);
  });

  it('ignores spaces around the name and the Unicode form', () => {
    expect(sameExpense('  Fuel  ', 15, saved)).toBe(true);
    expect(sameExpense('Cafe\u{301}', 1, { name: 'Caf\u{e9}', amount: 1 })).toBe(true);
  });

  it('compares the amount in whole cents', () => {
    expect(sameExpense('Fuel', 15.0, saved)).toBe(true);
    expect(sameExpense('Fuel', 15.01, saved)).toBe(false);
    expect(sameExpense('Fuel', 0.1 + 0.2, { name: 'Fuel', amount: 0.3 })).toBe(true);
  });

  it('is false for another name, with the case counted', () => {
    expect(sameExpense('Oil', 15, saved)).toBe(false);
    expect(sameExpense('fuel', 15, saved)).toBe(false);
  });

  it('is false for a cleared amount', () => {
    expect(sameExpense('Fuel', null, saved)).toBe(false);
  });
});
