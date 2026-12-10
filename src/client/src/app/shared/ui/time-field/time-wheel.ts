/*
 * The pure parts of the time dialog's wheels (BUG-014, Design Note "Visit form on iPhone: our own Date and time
 * fields", decisions B2 and C2): an `HH:mm` value as the three wheels show it and back, where an empty field opens,
 * and the row a wheel's scroll stops on. The component only reads `scrollTop` and the row height.
 */

/** Morning or afternoon, as the third wheel shows it. */
export type Period = 'AM' | 'PM';

/** A time of day as the wheels show it: the hour 1 to 12, the minute 0 to 59 and AM or PM. */
export interface TimeParts {
  readonly hour: number;
  readonly minute: number;
  readonly period: Period;
}

/** The rows of the Hour wheel, top to bottom: 1 to 12 (it goes round: 12 is followed by 1). */
export const HOUR_ROWS: readonly string[] = Array.from({ length: 12 }, (_, i) => String(i + 1));
/** The rows of the Minute wheel: 00 to 59 (it goes round: 59 is followed by 00). */
export const MINUTE_ROWS: readonly string[] = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, '0'),
);
/** The rows of the AM or PM wheel: two rows, no loop. */
export const PERIOD_ROWS: readonly Period[] = ['AM', 'PM'];

/** Where an empty Start time opens, and an empty End time with no Start time (the layout `time_dialog_start`). */
export const DEFAULT_TIME = '08:00';

/** `HH:mm`, or `HH:mm:ss` as the API sends a time of day. */
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** The hours and minutes of an `HH:mm` (or `HH:mm:ss`) value, or `null` for an empty or invalid one. */
function clockOf(value: string): { hours: number; minutes: number } | null {
  const match = TIME_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] === undefined ? 0 : Number(match[3]);
  return hours > 23 || minutes > 59 || seconds > 59 ? null : { hours, minutes };
}

function hhmm(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** The wheels' hour, minute and AM or PM of an `HH:mm` value (00 is 12 AM, 12 is 12 PM); `null` when empty or invalid. */
export function timeParts(value: string): TimeParts | null {
  const clock = clockOf(value);
  if (clock === null) {
    return null;
  }
  return {
    hour: clock.hours % 12 || 12,
    minute: clock.minutes,
    period: clock.hours < 12 ? 'AM' : 'PM',
  };
}

/** The `HH:mm` value of the wheels: 12 AM is `00`, 12 PM is `12`. */
export function timeValue({ hour, minute, period }: TimeParts): string {
  return hhmm((hour % 12) + (period === 'PM' ? 12 : 0), minute);
}

/** One hour after an `HH:mm` value, past midnight back to `00` (23:30 gives 00:30). */
export function hourAfter(value: string): string {
  const clock = clockOf(value);
  return clock === null ? DEFAULT_TIME : hhmm((clock.hours + 1) % 24, clock.minutes);
}

/**
 * The value the time dialog opens on: the field's own value; for an empty field one hour after `after` (the Start
 * time, for the End time), or 8:00 AM when there is none.
 */
export function openingTime(value: string, after = ''): string {
  const own = clockOf(value);
  if (own !== null) {
    return hhmm(own.hours, own.minutes);
  }
  return clockOf(after) === null ? DEFAULT_TIME : hourAfter(after);
}

/**
 * The row a wheel stops on: with the list padded by half a wheel less half a row at both ends, row `i` is in the
 * middle at `scrollTop = i × rowHeight`, so the nearest row is `scrollTop / rowHeight` rounded, kept in the list.
 */
export function rowAt(scrollTop: number, rowHeight: number, rowCount: number): number {
  if (rowHeight <= 0 || rowCount <= 0) {
    return 0;
  }
  return Math.min(rowCount - 1, Math.max(0, Math.round(scrollTop / rowHeight)));
}

/**
 * The rows a looping wheel has on each side of its middle copy, at least. A fling on a phone can run a long way, and a
 * wheel is moved back to its middle copy only when it stops: with too few rows a fast fling runs off the end into the
 * empty padding, and the numbers come back only after the stop.
 */
export const LOOP_ROWS_EACH_SIDE = 120;

/** How many times a looping wheel lists its options: an odd number, with `LOOP_ROWS_EACH_SIDE` rows each side of the middle. */
export function loopCopies(optionCount: number): number {
  return 2 * Math.ceil(LOOP_ROWS_EACH_SIDE / optionCount) + 1;
}

/** The option a row of a looping wheel shows: its rows are the options `loopCopies` times over. */
export function loopIndex(row: number, optionCount: number): number {
  return ((row % optionCount) + optionCount) % optionCount;
}

/** The row of an option in the middle copy of a looping wheel, where the wheel is re-centred when it stops. */
export function middleRow(index: number, optionCount: number): number {
  return Math.floor(loopCopies(optionCount) / 2) * optionCount + loopIndex(index, optionCount);
}

/**
 * The option `step` rows from `index` (an arrow key, Page Up or Page Down): a looping wheel goes round, the AM or PM
 * wheel stops at its ends.
 */
export function steppedIndex(
  index: number,
  step: number,
  optionCount: number,
  loop: boolean,
): number {
  return loop
    ? loopIndex(index + step, optionCount)
    : Math.min(optionCount - 1, Math.max(0, index + step));
}
