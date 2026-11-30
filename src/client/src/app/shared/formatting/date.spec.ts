import { dayNumberOf, formatDate, formatVisitDay, mondayWeekday, parseDate } from './date';

describe('formatVisitDay', () => {
  it.each([
    ['2026-11-25', '2026-11-25', 'Today'],
    ['2026-11-26', '2026-11-25', 'Tomorrow'],
    ['2026-11-24', '2026-11-25', 'Yesterday'],
    ['2026-12-01', '2026-11-30', 'Tomorrow'],
    ['2026-11-30', '2026-12-01', 'Yesterday'],
    ['2027-01-01', '2026-12-31', 'Tomorrow'],
    ['2026-12-31', '2027-01-01', 'Yesterday'],
    ['2028-03-01', '2028-02-29', 'Tomorrow'],
    ['2026-11-23', '2026-11-25', 'Mon, Nov 23'],
    ['2026-11-30', '2026-11-25', 'Mon, Nov 30'],
    ['2026-11-27', '2026-11-25', 'Fri, Nov 27'],
    ['2026-01-01', '2026-11-25', 'Thu, Jan 1'],
    ['2027-01-07', '2026-11-25', 'Thu, Jan 7, 2027'],
    ['2025-12-30', '2026-11-25', 'Tue, Dec 30, 2025'],
    ['1969-12-31', '2026-11-25', 'Wed, Dec 31, 1969'],
  ])('shows %s as seen on %s as "%s"', (date, today, expected) => {
    expect(formatVisitDay(date, today)).toBe(expected);
  });

  it('throws for an invalid date', () => {
    expect(() => formatVisitDay('2026-02-30', '2026-11-25')).toThrow(RangeError);
  });
});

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

describe('day arithmetic', () => {
  it('counts calendar days from one date to another, across month, year and leap days', () => {
    expect(dayNumberOf('2026-12-01') - dayNumberOf('2026-11-30')).toBe(1);
    expect(dayNumberOf('2027-01-01') - dayNumberOf('2026-12-31')).toBe(1);
    expect(dayNumberOf('2028-03-01') - dayNumberOf('2028-02-28')).toBe(2);
    expect(dayNumberOf('2026-11-30') - dayNumberOf('2026-11-24')).toBe(6);
    expect(() => dayNumberOf('2026-02-30')).toThrow(RangeError);
  });

  it('numbers the weekday from Monday: Monday 0 to Sunday 6', () => {
    expect(mondayWeekday(dayNumberOf('2026-11-30'))).toBe(0); // Monday
    expect(mondayWeekday(dayNumberOf('2026-12-03'))).toBe(3); // Thursday
    expect(mondayWeekday(dayNumberOf('2026-12-06'))).toBe(6); // Sunday
    expect(mondayWeekday(dayNumberOf('1969-12-28'))).toBe(6); // Sunday before the epoch
    expect(mondayWeekday(0)).toBe(3); // 1 Jan 1970 was a Thursday
  });
});
