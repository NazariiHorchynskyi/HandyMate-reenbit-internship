import { dateText, pad, wallClock } from './date';

const EN_DASH = '–';
/** `HH:mm`, or `HH:mm:ss` as the API sends a time of day; the seconds are checked and not shown. */
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

function timeText(hours: number, minutes: number): string {
  return `${hours % 12 || 12}:${pad(minutes)} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** `11/05/2026, 3:20 PM` in `timeZone`. */
export function formatDateTime(instant: Date, timeZone?: string): string {
  const clock = wallClock(instant, timeZone);
  return `${dateText(clock)}, ${timeText(clock.hours, clock.minutes)}`;
}

/** `8:00 AM–12:00 PM` from `HH:mm` or `HH:mm:ss` strings or `Date`s (shown in `timeZone`). */
export function formatTimeRange(
  start: Date | string,
  end: Date | string,
  timeZone?: string,
): string {
  return `${formatTime(start, timeZone)}${EN_DASH}${formatTime(end, timeZone)}`;
}

/** One time of day, `8:00 AM`, from an `HH:mm` or `HH:mm:ss` string or a `Date` (shown in `timeZone`). */
export function formatTime(value: Date | string, timeZone?: string): string {
  if (typeof value !== 'string') {
    const { hours, minutes } = wallClock(value, timeZone);
    return timeText(hours, minutes);
  }
  const match = TIME_PATTERN.exec(value);
  const hours = match ? Number(match[1]) : NaN;
  const minutes = match ? Number(match[2]) : NaN;
  const seconds = match?.[3] === undefined ? 0 : Number(match[3]);
  if (!match || hours > 23 || minutes > 59 || seconds > 59) {
    throw new RangeError(`Invalid time: ${value}`);
  }
  return timeText(hours, minutes);
}
