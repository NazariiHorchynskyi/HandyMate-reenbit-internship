import { REQUIRED, ValidationError, metadata, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode, CreateVisitRequest } from '../../api/generated/api-client';
import { formatTimeRange } from '../../shared/formatting/formatting';
import { cleanOneLine } from './one-line-text';
import { VisitNow } from '../../shared/time/visit-now';
import { VisitView } from './visit-view';

/** The longest Purpose (the server's `JobRules.PurposeMaxLength`), counted after trimming. */
export const VISIT_PURPOSE_MAX_LENGTH = 100;

/** The texts of the Visit sheet: the texts of the server's `visit.*` codes, from `error-messages.ts`. */
export const VISIT_MESSAGES = {
  dateRequired: errorMessageFor(ApiProblemDetailsCode.Visit_date_required),
  startRequired: errorMessageFor(ApiProblemDetailsCode.Visit_start_time_required),
  endRequired: errorMessageFor(ApiProblemDetailsCode.Visit_end_time_required),
  endNotAfterStart: errorMessageFor(ApiProblemDetailsCode.Visit_end_not_after_start),
  purposeRequired: errorMessageFor(ApiProblemDetailsCode.Visit_purpose_required),
  purposeTooLong: errorMessageFor(ApiProblemDetailsCode.Visit_purpose_too_long),
  dateInPast: errorMessageFor(ApiProblemDetailsCode.Visit_date_in_past),
  pastLocked: errorMessageFor(ApiProblemDetailsCode.Visit_past_locked),
} as const;

/** The `kind` of each error of the Visit sheet's fields. */
export const VISIT_ERROR = {
  dateRequired: 'visitDateRequired',
  startRequired: 'visitStartRequired',
  endRequired: 'visitEndRequired',
  endNotAfterStart: 'visitEndNotAfterStart',
  purposeRequired: 'visitPurposeRequired',
  purposeTooLong: 'visitPurposeTooLong',
} as const;

/**
 * What the Visit sheet's fields hold: `date` as `yyyy-MM-dd`, `start` and `end` as `HH:mm` (what `type="date"` and
 * `type="time"` give), each `''` while empty, and the Purpose as typed.
 */
export interface VisitModel {
  date: string;
  start: string;
  end: string;
  purpose: string;
}

/** `HH:mm:ss` (the request) to `HH:mm` (a time field); `''` stays `''`. */
export function toFieldTime(time: string): string {
  return time.slice(0, 5);
}

/** `HH:mm` (a time field) to `HH:mm:ss` (the request). */
export function toRequestTime(time: string): string {
  return time.length === 5 ? `${time}:00` : time;
}

/** The Visit of the New job form's list as the card and the sheet take it (the sheet always sets every field). */
export function visitViewOf(request: CreateVisitRequest): VisitView {
  return {
    date: request.date ?? '',
    startTime: request.startTime ?? '',
    endTime: request.endTime ?? '',
    purpose: request.purpose ?? '',
  };
}

/** A Visit the sheet saved, as the Job request takes it. */
export function requestOf(visit: VisitView): CreateVisitRequest {
  return {
    date: visit.date,
    startTime: visit.startTime,
    endTime: visit.endTime,
    purpose: visit.purpose,
  };
}

/** The fields of the sheet for a Visit, or for Add visit (`null`) on `today` with the rest empty. */
export function visitModelOf(visit: VisitView | null, today: string): VisitModel {
  return visit === null
    ? { date: today, start: '', end: '', purpose: '' }
    : {
        date: visit.date,
        start: toFieldTime(visit.startTime),
        end: toFieldTime(visit.endTime),
        purpose: visit.purpose,
      };
}

/** The valid fields as the Visit the sheet emits: `HH:mm:ss` and the Purpose on one trimmed line. */
export function visitOfModel(model: VisitModel): VisitView {
  return {
    date: model.date,
    startTime: toRequestTime(model.start),
    endTime: toRequestTime(model.end),
    purpose: cleanOneLine(model.purpose),
  };
}

/** The end is earlier than the start, so it is on the next day (`HH:mm` or `HH:mm:ss`; an empty time is never). */
export function endsNextDay(start: string, end: string): boolean {
  return start !== '' && end !== '' && toFieldTime(end) < toFieldTime(start);
}

/** `yyyy-MM-dd` plus `days`, across month and year ends. */
function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, day + days);
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

/**
 * The Visit is over and can no longer be added, changed or removed: the same rule as the server's
 * `JobRules.IsVisitLocked`. Over once both its day and its end have passed: a Visit within one day at midnight after its
 * day, a Visit that ends the next day (an end earlier than the start) at its end time on that day. `now` is the
 * Provider's date and time (`VISIT_NOW`), and times are compared to the minute, as `now` has no seconds. Not copied
 * from the server: its `DateOnly.MaxValue` guard (a Visit on the last day never locks) and the daylight-saving clamp of
 * `JobRules.NowIn` (a repeated hour locks a Visit once).
 */
export function isVisitOver(
  visit: Pick<VisitView, 'date' | 'startTime' | 'endTime'>,
  now: VisitNow,
): boolean {
  const dayOver = `${addDays(visit.date, 1)}T00:00`;
  const endDate = endsNextDay(visit.startTime, visit.endTime) ? addDays(visit.date, 1) : visit.date;
  const end = `${endDate}T${toFieldTime(visit.endTime)}`;
  // `yyyy-MM-ddTHH:mm` strings order as the instants they name.
  const lockedAt = end > dayOver ? end : dayOver;
  return `${now.date}T${now.time}` >= lockedAt;
}

/** Minutes in a day: a Visit dated the day before starts this much earlier, one dated the next day this much later. */
const DAY_MINUTES = 24 * 60;

/** A Visit's date and times, as the overlap rule reads them (`HH:mm` or `HH:mm:ss`; a time may be `''`). */
export interface VisitSlot {
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
}

/** A Visit's window in minutes from midnight of the picked day; `end` is always after `start`. */
export interface VisitWindow {
  readonly start: number;
  readonly end: number;
}

/** Where an overlapping Visit is dated, seen from the picked day. */
export type OverlapDay = 'before' | 'same' | 'next';

/** The Visit an overlap warning names, and where it is dated. */
export interface Overlap<T extends VisitSlot = VisitSlot> {
  readonly visit: T;
  readonly day: OverlapDay;
}

const OVERLAP_DAY_TEXT: Record<OverlapDay, string> = {
  before: 'the day before',
  same: 'that day',
  next: 'the next day',
};

/** `HH:mm` or `HH:mm:ss` as minutes from midnight. */
function minutesOf(time: string): number {
  const [hours, minutes] = toFieldTime(time).split(':').map(Number);
  return hours * 60 + minutes;
}

/** Where `date` is from `day`: the day before, the same day or the next day; `null` for any other day. */
function overlapDayOf(date: string, day: string): OverlapDay | null {
  if (date === day) {
    return 'same';
  }
  if (date === addDays(day, -1)) {
    return 'before';
  }
  return date === addDays(day, 1) ? 'next' : null;
}

/**
 * The window of `visit` in minutes from midnight of `day` (Design Note 3.3-T4, decision C2): a Visit dated the day
 * before starts at −1440 plus its start, one dated the next day at +1440 plus its start, and an end earlier than the
 * start is the next day (+1440). `null` while a time is missing or the end equals the start (nothing to compare), and
 * for a Visit dated any other day.
 */
export function visitWindow(visit: VisitSlot, day: string): VisitWindow | null {
  const { startTime, endTime } = visit;
  if (startTime === '' || endTime === '' || toFieldTime(startTime) === toFieldTime(endTime)) {
    return null;
  }
  const where = overlapDayOf(visit.date, day);
  if (where === null) {
    return null;
  }
  const offset = where === 'before' ? -DAY_MINUTES : where === 'next' ? DAY_MINUTES : 0;
  const start = offset + minutesOf(startTime);
  const end = offset + minutesOf(endTime) + (endsNextDay(startTime, endTime) ? DAY_MINUTES : 0);
  return { start, end };
}

/**
 * The Visit of `others` that overlaps `window` (a window on `day`) and starts earliest, with where it is dated; `null`
 * when none does. Of two that start at the same minute, the one that ends first; then the first in `others`. Windows
 * overlap when one starts before the other ends and ends after it starts, so windows that only touch (10:00–12:00 and
 * 12:00–1:00) don't.
 */
export function firstOverlap<T extends VisitSlot>(
  window: VisitWindow,
  others: readonly T[],
  day: string,
): Overlap<T> | null {
  let first: { overlap: Overlap<T>; start: number; end: number } | null = null;
  for (const visit of others) {
    const other = visitWindow(visit, day);
    const where = overlapDayOf(visit.date, day);
    if (
      other === null ||
      where === null ||
      !(window.start < other.end && window.end > other.start)
    ) {
      continue;
    }
    if (
      first === null ||
      other.start < first.start ||
      (other.start === first.start && other.end < first.end)
    ) {
      first = { overlap: { visit, day: where }, start: other.start, end: other.end };
    }
  }
  return first?.overlap ?? null;
}

/**
 * The warning under End time: "You have another visit 10:00 AM–12:00 PM that day." (or "the day before", "the next
 * day"). The times are cut to `HH:mm` first, so seconds or a fraction from the server never make the formatting throw.
 */
export function overlapWarning(overlap: Overlap): string {
  const { visit, day } = overlap;
  const window = formatTimeRange(toFieldTime(visit.startTime), toFieldTime(visit.endTime));
  return `You have another visit ${window} ${OVERLAP_DAY_TEXT[day]}.`;
}

/** Date: required. */
export function visitDateErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value === ''
    ? [{ kind: VISIT_ERROR.dateRequired, message: VISIT_MESSAGES.dateRequired }]
    : [];
}

/** Start time: required. */
export function visitStartErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value === ''
    ? [{ kind: VISIT_ERROR.startRequired, message: VISIT_MESSAGES.startRequired }]
    : [];
}

/** End time: required, and not equal to the start (an earlier one is the next day, decision F of 3.3-T1b). */
export function visitEndErrors(value: string, start: string): ValidationError.WithoutFieldTree[] {
  if (value === '') {
    return [{ kind: VISIT_ERROR.endRequired, message: VISIT_MESSAGES.endRequired }];
  }
  return start !== '' && toFieldTime(value) === toFieldTime(start)
    ? [{ kind: VISIT_ERROR.endNotAfterStart, message: VISIT_MESSAGES.endNotAfterStart }]
    : [];
}

/** Purpose: required, up to 100 characters on one trimmed line; no limit while typing. */
export function visitPurposeErrors(value: string): ValidationError.WithoutFieldTree[] {
  const purpose = cleanOneLine(value);
  if (purpose.length === 0) {
    return [{ kind: VISIT_ERROR.purposeRequired, message: VISIT_MESSAGES.purposeRequired }];
  }
  return purpose.length > VISIT_PURPOSE_MAX_LENGTH
    ? [{ kind: VISIT_ERROR.purposeTooLong, message: VISIT_MESSAGES.purposeTooLong }]
    : [];
}

/**
 * The client rules of the Visit sheet, as a Signal Forms schema. A Visit that is over is checked on Save, with "now"
 * read then, not here.
 */
export const visitSchema = schema<VisitModel>((path) => {
  // Sets `required` on each field (the `*` is hidden from screen readers); the texts are the validators' below.
  for (const field of [path.date, path.start, path.end, path.purpose]) {
    metadata(field, REQUIRED, () => true);
  }
  validate(path.date, ({ value }) => visitDateErrors(value()));
  validate(path.start, ({ value }) => visitStartErrors(value()));
  validate(path.end, ({ value, valueOf }) => visitEndErrors(value(), valueOf(path.start)));
  validate(path.purpose, ({ value }) => visitPurposeErrors(value()));
});
