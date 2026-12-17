import { ERROR_MESSAGES, FALLBACK_ERROR_MESSAGE } from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { toJobError } from './job-errors';

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

function exception(status: number) {
  return new SwaggerException('x', status, '', {}, null);
}

describe('toJobError', () => {
  it('puts the texts of the known parts under them, in the order sent, a text once per part', () => {
    const error = problem(400, ApiProblemDetailsCode.Validation_failed, {
      errors: [
        { field: 'visits', code: ApiProblemDetailsCode.Job_visits_required },
        { field: 'Description', code: ApiProblemDetailsCode.Job_description_required },
        { field: 'description', code: ApiProblemDetailsCode.Job_description_required },
        { field: 'address', code: ApiProblemDetailsCode.Job_address_too_long },
        { field: 'address', code: ApiProblemDetailsCode.Job_address_invalid },
        { field: 'customerId', code: ApiProblemDetailsCode.Job_customer_required },
        { field: 'visits[0].date', code: ApiProblemDetailsCode.Visit_date_in_past },
        'not an error',
      ],
    });

    expect(toJobError(error)).toEqual({
      kind: 'fields',
      errors: [
        { field: 'visits', message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_visits_required] },
        {
          field: 'description',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_description_required],
        },
        {
          field: 'address',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_address_too_long],
        },
        { field: 'address', message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_address_invalid] },
        {
          field: 'customerId',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_customer_required],
        },
      ],
    });
  });

  it('makes job.customer_not_found a Customer who is gone, whatever else is wrong', () => {
    const error = problem(400, ApiProblemDetailsCode.Validation_failed, {
      errors: [{ field: 'customerId', code: ApiProblemDetailsCode.Job_customer_not_found }],
    });

    expect(toJobError(error)).toEqual({ kind: 'customerGone' });
    expect(
      toJobError(
        problem(400, ApiProblemDetailsCode.Validation_failed, {
          errors: [
            { field: 'address', code: ApiProblemDetailsCode.Job_address_invalid },
            { field: 'customerId', code: ApiProblemDetailsCode.Job_customer_not_found },
          ],
        }),
      ),
    ).toEqual({ kind: 'customerGone' });
  });

  it("shows a Visit's own error (visits[0].date) as a banner with the text of its code", () => {
    const error = problem(400, ApiProblemDetailsCode.Validation_failed, {
      errors: [{ field: 'visits[0].date', code: ApiProblemDetailsCode.Visit_date_in_past }],
    });

    expect(toJobError(error)).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past],
    });
  });

  it.each([
    ['no errors', {}],
    ['only items that are not errors', { errors: ['x', { field: 1 }] }],
  ])('shows a 400 with %s as the banner of validation.failed', (_, extra) => {
    expect(toJobError(problem(400, ApiProblemDetailsCode.Validation_failed, extra))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it('maps server.unexpected to network', () => {
    expect(toJobError(problem(500, ApiProblemDetailsCode.Server_unexpected))).toEqual({
      kind: 'network',
    });
  });

  it.each([0, 500, 502, 503])('maps status %d with no body to network', (status) => {
    expect(toJobError(exception(status))).toEqual({ kind: 'network' });
  });

  it('maps a body with status 5xx to network whatever its code', () => {
    expect(toJobError(problem(503, ApiProblemDetailsCode.Visit_date_in_past))).toEqual({
      kind: 'network',
    });
    expect(
      toJobError(
        problem(502, ApiProblemDetailsCode.Validation_failed, {
          errors: [{ field: 'description', code: ApiProblemDetailsCode.Job_description_required }],
        }),
      ),
    ).toEqual({ kind: 'network' });
  });

  it('reads status from a plain object too (no instanceof)', () => {
    expect(toJobError({ status: 0 })).toEqual({ kind: 'network' });
  });

  it('shows any other code as its banner, a 429 with no body as rate_limit.exceeded', () => {
    expect(toJobError(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
    expect(toJobError(problem(400, ApiProblemDetailsCode.Visit_date_in_past))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past],
    });
    expect(toJobError(exception(429))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it('shows anything unknown as the fallback', () => {
    expect(toJobError(exception(400))).toEqual({ kind: 'banner', message: FALLBACK_ERROR_MESSAGE });
    expect(toJobError(new Error('x'))).toEqual({ kind: 'banner', message: FALLBACK_ERROR_MESSAGE });
  });

  /*
   * Edit job (Design Note 3.6-T2, decision B1): the answers only `PUT /api/jobs/{id}` gives. A create never gets a 409, a
   * 404 or a Job rule on `id`.
   */
  describe('Edit job answers', () => {
    it('maps resource.changed_elsewhere and a bare 409 to conflict', () => {
      expect(toJobError(problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere))).toEqual({
        kind: 'conflict',
      });
      expect(toJobError(exception(409))).toEqual({ kind: 'conflict' });
    });

    it('maps resource.not_found and a bare 404 to reload', () => {
      expect(toJobError(problem(404, ApiProblemDetailsCode.Resource_not_found))).toEqual({
        kind: 'reload',
      });
      expect(toJobError(exception(404))).toEqual({ kind: 'reload' });
    });

    it.each([ApiProblemDetailsCode.Job_locked, ApiProblemDetailsCode.Job_completed_locked])(
      'maps a 400 with %s on id to reload, even next to a field error',
      (code) => {
        expect(
          toJobError(
            problem(400, ApiProblemDetailsCode.Validation_failed, {
              errors: [{ field: 'id', code }],
            }),
          ),
        ).toEqual({ kind: 'reload' });
        expect(
          toJobError(
            problem(400, ApiProblemDetailsCode.Validation_failed, {
              errors: [
                { field: 'description', code: ApiProblemDetailsCode.Job_description_required },
                { field: 'Id', code },
              ],
            }),
          ),
        ).toEqual({ kind: 'reload' });
      },
    );

    it('keeps another code on id, and job.locked on another field, as a banner', () => {
      expect(
        toJobError(
          problem(400, ApiProblemDetailsCode.Validation_failed, {
            errors: [{ field: 'id', code: ApiProblemDetailsCode.Job_already_canceled }],
          }),
        ),
      ).toEqual({
        kind: 'banner',
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_already_canceled],
      });
      expect(
        toJobError(
          problem(400, ApiProblemDetailsCode.Validation_failed, {
            errors: [{ field: 'version', code: ApiProblemDetailsCode.Job_locked }],
          }),
        ),
      ).toEqual({ kind: 'banner', message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_locked] });
    });

    it('keeps no signal and a 5xx as network, whatever the code', () => {
      expect(toJobError(problem(503, ApiProblemDetailsCode.Resource_changed_elsewhere))).toEqual({
        kind: 'network',
      });
      expect(toJobError(problem(500, ApiProblemDetailsCode.Resource_not_found))).toEqual({
        kind: 'network',
      });
    });
  });
});
