import { ERROR_MESSAGES } from '../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  SwaggerException,
} from '../../api/generated/api-client';
import { toVisitError } from './visit-errors';

/*
 * `toVisitError` (Design Note 3.3-T3, section 4): what a failed `addVisit`, `updateVisit` or `deleteVisit` shows in the
 * Visit sheet. The generated client throws the problem body itself, or a `SwaggerException`; both have `status`, only
 * the body has `code`.
 */

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

function validation(...errors: { field: string; code: string }[]) {
  return problem(400, ApiProblemDetailsCode.Validation_failed, errors);
}

describe('toVisitError', () => {
  it('maps the four fields of the server to the fields of the sheet, each text once, in the order sent', () => {
    expect(
      toVisitError(
        validation(
          { field: 'purpose', code: ApiFieldErrorCode.Visit_purpose_required },
          { field: 'endTime', code: ApiFieldErrorCode.Visit_end_not_after_start },
          { field: 'startTime', code: ApiFieldErrorCode.Visit_start_time_required },
          { field: 'date', code: ApiFieldErrorCode.Visit_date_in_past },
          { field: 'date', code: ApiFieldErrorCode.Visit_date_in_past },
        ),
      ),
    ).toEqual({
      kind: 'fields',
      errors: [
        { field: 'purpose', message: ERROR_MESSAGES[ApiProblemDetailsCode.Visit_purpose_required] },
        {
          field: 'end',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Visit_end_not_after_start],
        },
        {
          field: 'start',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Visit_start_time_required],
        },
        { field: 'date', message: ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past] },
      ],
    });
  });

  it('compares the names of the fields without case', () => {
    expect(
      toVisitError(
        validation({ field: 'StartTime', code: ApiFieldErrorCode.Visit_start_time_required }),
      ),
    ).toMatchObject({ kind: 'fields', errors: [{ field: 'start' }] });
  });

  it('is a conflict for a 409, with or without the body', () => {
    expect(toVisitError(problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere))).toEqual({
      kind: 'conflict',
    });
    expect(toVisitError(new SwaggerException('x', 409, '', {}, null))).toEqual({
      kind: 'conflict',
    });
  });

  it('is a conflict for job.visits_required, visit.past_locked and job.too_many_visits, on any field', () => {
    for (const [field, code] of [
      ['visits', ApiFieldErrorCode.Job_visits_required],
      ['visitId', ApiFieldErrorCode.Visit_past_locked],
      ['visits', ApiFieldErrorCode.Job_too_many_visits],
    ] as const) {
      expect(toVisitError(validation({ field, code })), code).toEqual({ kind: 'conflict' });
    }
  });

  it('is gone for a 404, with or without the body', () => {
    expect(toVisitError(problem(404, ApiProblemDetailsCode.Resource_not_found))).toEqual({
      kind: 'gone',
    });
    expect(toVisitError(new SwaggerException('x', 404, '', {}, null))).toEqual({ kind: 'gone' });
  });

  it('is the network for no connection, any 5xx and server.unexpected', () => {
    expect(toVisitError(new SwaggerException('x', 0, '', {}, null))).toEqual({ kind: 'network' });
    expect(toVisitError(new SwaggerException('x', 502, '', {}, null))).toEqual({
      kind: 'network',
    });
    expect(toVisitError(problem(500, ApiProblemDetailsCode.Server_unexpected))).toEqual({
      kind: 'network',
    });
    expect(toVisitError(problem(200, ApiProblemDetailsCode.Server_unexpected))).toEqual({
      kind: 'network',
    });
  });

  it('is the text of the code as a banner for any other code, and of 429 with no code', () => {
    expect(
      toVisitError(validation({ field: 'jobId', code: ApiFieldErrorCode.Job_locked })),
    ).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_locked],
    });
    expect(toVisitError(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
    expect(toVisitError(new SwaggerException('x', 429, '', {}, null))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it('is the text of validation.failed when it has no errors, and the fallback for anything unknown', () => {
    expect(toVisitError(validation())).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
    expect(toVisitError(new SwaggerException('x', 400, '', {}, null))).toMatchObject({
      kind: 'banner',
    });
    expect(toVisitError(undefined)).toMatchObject({ kind: 'banner' });
    expect(toVisitError('boom')).toMatchObject({ kind: 'banner' });
  });
});
