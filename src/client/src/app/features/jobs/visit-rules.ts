import { REQUIRED, ValidationError, metadata, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode, CreateVisitRequest } from '../../api/generated/api-client';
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
