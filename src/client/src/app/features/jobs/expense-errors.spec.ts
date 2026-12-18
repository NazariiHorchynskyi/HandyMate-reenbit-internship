import { ERROR_MESSAGES, FALLBACK_ERROR_MESSAGE } from '../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  SwaggerException,
} from '../../api/generated/api-client';
import { toExpenseError } from './expense-errors';

/*
 * `toExpenseError` (Design Note 6.1-T2): what a failed `addExpense` shows in the New expense sheet. The generated
 * client throws the problem body itself, or a `SwaggerException`; both have `status`, only the body has `code`.
 */

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

function validation(...errors: { field: string; code: string }[]) {
  return problem(400, ApiProblemDetailsCode.Validation_failed, errors);
}

function bare(status: number) {
  return new SwaggerException('x', status, '', {}, null);
}

describe('toExpenseError', () => {
  it('maps the name and amount codes to their fields, in the order sent, one text per field', () => {
    expect(
      toExpenseError(
        validation(
          { field: 'amount', code: ApiFieldErrorCode.Expense_amount_out_of_range },
          { field: 'name', code: ApiFieldErrorCode.Expense_name_too_long },
          { field: 'name', code: ApiFieldErrorCode.Expense_name_one_line },
        ),
      ),
    ).toEqual({
      kind: 'fields',
      errors: [
        {
          field: 'amount',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Expense_amount_out_of_range],
        },
        { field: 'name', message: ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_too_long] },
      ],
    });
  });

  it('reads the field names without case', () => {
    expect(
      toExpenseError(validation({ field: 'Name', code: ApiFieldErrorCode.Expense_name_required })),
    ).toEqual({
      kind: 'fields',
      errors: [
        { field: 'name', message: ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_required] },
      ],
    });
  });

  it('expense.too_many is tooMany, whatever else is sent with it', () => {
    expect(
      toExpenseError(validation({ field: 'expenses', code: ApiFieldErrorCode.Expense_too_many })),
    ).toEqual({ kind: 'tooMany' });
    expect(
      toExpenseError(
        validation(
          { field: 'name', code: ApiFieldErrorCode.Expense_name_required },
          { field: 'expenses', code: ApiFieldErrorCode.Expense_too_many },
        ),
      ),
    ).toEqual({ kind: 'tooMany' });
  });

  it('a validation error of another field only is a banner with its text', () => {
    expect(
      toExpenseError(validation({ field: 'jobId', code: ApiFieldErrorCode.Job_locked })),
    ).toEqual({ kind: 'banner', message: ERROR_MESSAGES[ApiProblemDetailsCode.Job_locked] });
  });

  it('a validation error with no field errors is a banner with the text of validation.failed', () => {
    expect(toExpenseError(validation())).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it.each([
    ['no connection (status 0)', bare(0)],
    ['a bare 502', bare(502)],
    ['server.unexpected', problem(500, ApiProblemDetailsCode.Server_unexpected)],
    ['a 503 with any code', problem(503, ApiProblemDetailsCode.Validation_failed)],
  ])('%s is network', (_, error) => {
    expect(toExpenseError(error)).toEqual({ kind: 'network' });
  });

  it.each([
    ['resource.changed_elsewhere', problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)],
    ['a bare 409', bare(409)],
  ])('%s is conflict', (_, error) => {
    expect(toExpenseError(error)).toEqual({ kind: 'conflict' });
  });

  it.each([
    ['resource.not_found', problem(404, ApiProblemDetailsCode.Resource_not_found)],
    ['a bare 404', bare(404)],
  ])('%s is gone', (_, error) => {
    expect(toExpenseError(error)).toEqual({ kind: 'gone' });
  });

  it('another code is a banner with its text', () => {
    expect(toExpenseError(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it('a bare 429 is rate_limit.exceeded', () => {
    expect(toExpenseError(bare(429))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it.each([
    ['a bare 400', bare(400)],
    ['something with no status', new Error('x')],
    ['nothing', undefined],
  ])('%s is a banner with the general text', (_, error) => {
    expect(toExpenseError(error)).toEqual({ kind: 'banner', message: FALLBACK_ERROR_MESSAGE });
  });
});
