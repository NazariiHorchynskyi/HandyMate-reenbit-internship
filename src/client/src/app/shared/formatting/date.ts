const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface WallClock extends DateParts {
  hours: number;
  minutes: number;
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

function dateTimeFormat(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone ?? '';
  let format = dateTimeFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });
    dateTimeFormats.set(key, format);
  }
  return format;
}

/** Calendar day and time of an instant in `timeZone`. Shared with `time.ts`. */
export function wallClock(instant: Date, timeZone?: string): WallClock {
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError('Invalid date');
  }
  const parts = dateTimeFormat(timeZone).formatToParts(instant);
  const get = (type: string): number => {
    const value = Number(parts.find((p) => p.type === type)?.value);
    if (Number.isNaN(value)) {
      throw new RangeError(`Missing ${type} in formatted date`);
    }
    return value;
  };
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hours: get('hour') % 24,
    minutes: get('minute'),
  };
}

function daysInMonth(year: number, month: number): number {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function parseDateParts(value: string): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new RangeError(`Invalid date: ${value}`);
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new RangeError(`Invalid date: ${value}`);
  }
  return { year, month, day };
}

/** `YYYY-MM-DD` to a `Date` at local midnight. */
export function parseDate(value: string): Date {
  const { year, month, day } = parseDateParts(value);
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, month - 1, day);
  return date;
}

export function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

export function dateText({ year, month, day }: DateParts): string {
  return `${pad(month)}/${pad(day)}/${pad(year, 4)}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The whole days from 1 Jan 1970 to the day, with no time zone (a calendar day, not an instant). */
function dayNumber({ year, month, day }: DateParts): number {
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day);
  return Math.round(utc.getTime() / DAY_MS);
}

/** `dayNumber` of a `YYYY-MM-DD` string; throws a `RangeError` for anything else. */
export function dayNumberOf(value: string): number {
  return dayNumber(parseDateParts(value));
}

/** The weekday of a `dayNumber`, counted from Monday: 0 is Monday and 6 is Sunday (weeks start on Monday). */
export function mondayWeekday(day: number): number {
  return (((day + 3) % 7) + 7) % 7;
}

/**
 * The day of a Visit as the Visit card shows it (Story 3.3), counted from `today` (both `YYYY-MM-DD`): "Today",
 * "Tomorrow", "Yesterday" (across month and year ends too), else the weekday, month and day ("Mon, Nov 23"), with the
 * year when it is not this year ("Thu, Jan 7, 2027").
 */
export function formatVisitDay(date: string, today: string): string {
  const parts = parseDateParts(date);
  const now = parseDateParts(today);
  switch (dayNumber(parts) - dayNumber(now)) {
    case 0:
      return 'Today';
    case 1:
      return 'Tomorrow';
    case -1:
      return 'Yesterday';
  }
  const shown = formatWeekdayDate(date);
  return parts.year === now.year ? shown : `${shown}, ${parts.year}`;
}

/** The weekday, month and day of a `YYYY-MM-DD` date, with no year: "Mon, Nov 23" (the Home header). */
export function formatWeekdayDate(date: string): string {
  const parts = parseDateParts(date);
  const weekday = WEEKDAYS[(((dayNumber(parts) + 4) % 7) + 7) % 7];
  return `${weekday}, ${MONTHS[parts.month - 1]} ${parts.day}`;
}

/** `MM/DD/YYYY`. A `YYYY-MM-DD` string ignores `timeZone`; a `Date` is shown in it. */
export function formatDate(value: Date | string, timeZone?: string): string {
  if (typeof value === 'string') {
    return dateText(parseDateParts(value));
  }
  return dateText(wallClock(value, timeZone));
}
