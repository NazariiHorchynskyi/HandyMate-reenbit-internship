import { ERROR_MESSAGES, FALLBACK_ERROR_MESSAGE } from '../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../api/generated/api-client';
import { toItemError } from './item-errors';

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

function exception(status: number) {
  return new SwaggerException('x', status, '', {}, null);
}

describe('toItemError', () => {
  it('maps a conflict, a missing item and a server error by their codes', () => {
    expect(toItemError(problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere))).toEqual({
      kind: 'conflict',
    });
    expect(toItemError(problem(404, ApiProblemDetailsCode.Resource_not_found))).toEqual({
      kind: 'notFound',
    });
    expect(toItemError(problem(500, ApiProblemDetailsCode.Server_unexpected))).toEqual({
      kind: 'network',
    });
  });

  it.each([0, 500, 502, 503])('maps status %d with no body to network', (status) => {
    expect(toItemError(exception(status))).toEqual({ kind: 'network' });
  });

  it('maps a 404, 409 and 429 with no body', () => {
    expect(toItemError(exception(404))).toEqual({ kind: 'notFound' });
    expect(toItemError(exception(409))).toEqual({ kind: 'conflict' });
    expect(toItemError(exception(429))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it('reads status and code from a plain object too (no instanceof)', () => {
    expect(toItemError({ status: 0 })).toEqual({ kind: 'network' });
  });

  it('puts the texts of known fields under them, in the order sent, once per field', () => {
    const error = problem(400, ApiProblemDetailsCode.Validation_failed, {
      errors: [
        { field: 'unitPrice', code: ApiProblemDetailsCode.Catalog_item_price_out_of_range },
        { field: 'Name', code: ApiProblemDetailsCode.Catalog_item_name_invalid },
        { field: 'name', code: ApiProblemDetailsCode.Catalog_item_name_too_long },
        { field: 'type', code: ApiProblemDetailsCode.Catalog_item_type_required },
        { field: 'taxStatus', code: ApiProblemDetailsCode.Catalog_item_tax_status_required },
        { field: 'colour', code: ApiProblemDetailsCode.Catalog_item_name_invalid },
        'not an error',
      ],
    });

    expect(toItemError(error)).toEqual({
      kind: 'fields',
      errors: [
        {
          field: 'unitPrice',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_price_out_of_range],
        },
        { field: 'name', message: ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_invalid] },
        {
          field: 'type',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_type_required],
        },
        {
          field: 'taxStatus',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_tax_status_required],
        },
      ],
    });
  });

  it.each([
    ['no errors', {}],
    ['only an unknown field', { errors: [{ field: 'colour', code: 'x' }] }],
  ])("shows a 400 with %s as the code's banner", (_, extra) => {
    expect(toItemError(problem(400, ApiProblemDetailsCode.Validation_failed, extra))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it('shows any other code as its banner, and anything unknown as the fallback', () => {
    expect(toItemError(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded))).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
    expect(toItemError(exception(400))).toEqual({
      kind: 'banner',
      message: FALLBACK_ERROR_MESSAGE,
    });
    expect(toItemError(new Error('x'))).toEqual({
      kind: 'banner',
      message: FALLBACK_ERROR_MESSAGE,
    });
  });
});
