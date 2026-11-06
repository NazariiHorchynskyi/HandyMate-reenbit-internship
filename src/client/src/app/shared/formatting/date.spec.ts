import { formatDate, parseDate } from './date';

describe('formatDate', () => {
  it.each([
    ['2026-11-06', '11/06/2026'],
    ['2026-01-02', '01/02/2026'],
    ['2024-02-29', '02/29/2024'],
    ['2026-12-31', '12/31/2026'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatDate(value)).toBe(expected);
  });

  it.each(['2026-02-30', '2026-13-01', '2026-00-10', '2025-02-29', '11/06/2026', '2026-1-1', ''])(
    'throws for invalid date "%s"',
    (value) => {
      expect(() => formatDate(value)).toThrow(RangeError);
    },
  );
});

describe('parseDate', () => {
  it('returns local midnight of the given day', () => {
    const date = parseDate('2026-11-06');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 10, 6]);
    expect([date.getHours(), date.getMinutes()]).toEqual([0, 0]);
  });

  it('supports years below 100', () => {
    expect(formatDate('0050-06-15')).toBe('06/15/0050');
    expect(formatDate('0000-01-01')).toBe('01/01/0000');
  });

  it('applies the Gregorian leap year rules', () => {
    expect(formatDate('2000-02-29')).toBe('02/29/2000');
    expect(() => formatDate('1900-02-29')).toThrow(RangeError);
  });

  it('throws for invalid input', () => {
    expect(() => parseDate('2026-02-30')).toThrow(RangeError);
  });
});

describe('formatDate with Date input', () => {
  it('formats the local calendar day', () => {
    expect(formatDate(new Date(2026, 10, 6, 23, 59))).toBe('11/06/2026');
  });

  it('throws for an invalid Date', () => {
    expect(() => formatDate(new Date(NaN))).toThrow(RangeError);
  });
});
