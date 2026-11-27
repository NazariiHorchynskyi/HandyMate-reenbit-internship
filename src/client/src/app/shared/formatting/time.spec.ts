import { formatDate } from './date';
import { formatDateTime, formatTime, formatTimeRange } from './time';

describe('formatTime', () => {
  it.each([
    ['00:00', '12:00 AM'],
    ['08:00:00', '8:00 AM'],
    ['12:00', '12:00 PM'],
    ['13:05:00', '1:05 PM'],
    ['23:59', '11:59 PM'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatTime(value)).toBe(expected);
  });

  it('throws for an invalid time', () => {
    expect(() => formatTime('24:00')).toThrow(RangeError);
  });
});

describe('formatTimeRange', () => {
  it.each([
    ['08:00', '12:00', '8:00 AM–12:00 PM'],
    ['00:00', '00:30', '12:00 AM–12:30 AM'],
    ['12:00', '12:30', '12:00 PM–12:30 PM'],
    ['13:05', '23:59', '1:05 PM–11:59 PM'],
  ])('formats %s-%s as %s', (start, end, expected) => {
    expect(formatTimeRange(start, end)).toBe(expected);
  });

  it.each([
    ['08:00:00', '12:00:00', '8:00 AM–12:00 PM'],
    ['14:30:00', '15:30:45', '2:30 PM–3:30 PM'],
    ['08:00', '12:00:00', '8:00 AM–12:00 PM'],
  ])('formats the API time of day %s-%s as %s, with no seconds shown', (start, end, expected) => {
    expect(formatTimeRange(start, end)).toBe(expected);
  });

  it('uses only regular spaces before AM/PM', () => {
    const result = formatTimeRange('08:00', '12:00');
    expect([...result].filter((c) => c !== ' ' && c.trim() === '')).toEqual([]);
    expect(result.split(' ')).toHaveLength(3);
  });

  it.each([
    ['24:00', '12:00'],
    ['08:60', '12:00'],
    ['8:00', '12:00'],
    ['08:00', 'noon'],
    ['08:00:60', '12:00'],
    ['08:00:5', '12:00'],
    ['08:00:00:00', '12:00'],
  ])('throws for invalid range %s-%s', (start, end) => {
    expect(() => formatTimeRange(start, end)).toThrow(RangeError);
  });
});

describe('time zone aware formatting of UTC instants', () => {
  // 2026-11-05 20:20 UTC; US DST ended on 2026-11-01, so New York is UTC-5, Los Angeles UTC-8.
  const instant = new Date(Date.UTC(2026, 10, 5, 20, 20));

  it('formats date and time in the given zone', () => {
    expect(formatDateTime(instant, 'America/New_York')).toBe('11/05/2026, 3:20 PM');
    expect(formatDateTime(instant, 'America/Los_Angeles')).toBe('11/05/2026, 12:20 PM');
  });

  it('moves the calendar day across zones', () => {
    const lateUtc = new Date(Date.UTC(2026, 10, 6, 2, 30));
    expect(formatDate(lateUtc, 'UTC')).toBe('11/06/2026');
    expect(formatDate(lateUtc, 'America/New_York')).toBe('11/05/2026');
    expect(formatDate(lateUtc, 'Pacific/Auckland')).toBe('11/06/2026');
  });

  it('handles midnight and noon', () => {
    expect(formatDateTime(new Date(Date.UTC(2026, 10, 5, 5, 0)), 'America/New_York')).toBe(
      '11/05/2026, 12:00 AM',
    );
    expect(formatDateTime(new Date(Date.UTC(2026, 10, 5, 17, 5)), 'America/New_York')).toBe(
      '11/05/2026, 12:05 PM',
    );
  });

  it('respects daylight saving time', () => {
    const summer = new Date(Date.UTC(2026, 6, 5, 20, 20));
    expect(formatDateTime(summer, 'America/New_York')).toBe('07/05/2026, 4:20 PM');
  });

  it('formats a time range of instants', () => {
    const end = new Date(Date.UTC(2026, 10, 5, 22, 0));
    expect(formatTimeRange(instant, end, 'America/New_York')).toBe('3:20 PM–5:00 PM');
  });

  it('ignores the zone for YYYY-MM-DD strings', () => {
    expect(formatDate('2026-11-06', 'Pacific/Auckland')).toBe('11/06/2026');
  });

  it('throws for an unknown zone or invalid instant', () => {
    expect(() => formatDateTime(instant, 'Mars/Base')).toThrow(RangeError);
    expect(() => formatDateTime(new Date(NaN), 'UTC')).toThrow(RangeError);
  });
});
