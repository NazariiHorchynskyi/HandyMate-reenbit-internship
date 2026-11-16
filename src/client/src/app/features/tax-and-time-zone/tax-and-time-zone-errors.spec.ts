import { ERROR_MESSAGES } from '../../api/error-messages';
import {
  ApiFieldError,
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  SwaggerException,
} from '../../api/generated/api-client';
import { COULD_NOT_SAVE_MESSAGE, toTaxAndTimeZoneError } from './tax-and-time-zone-errors';

function problem(
  code: ApiProblemDetailsCode,
  status: number,
  errors?: ApiFieldError[],
): ApiProblemDetails {
  return { type: 'about:blank', title: 'Problem', status, code, errors };
}

describe('toTaxAndTimeZoneError', () => {
  it('uses the agreed "Couldn\'t save" text', () => {
    expect(COULD_NOT_SAVE_MESSAGE).toBe(
      "Couldn't save. Check your signal and try again. Nothing you typed is lost.",
    );
  });

  it('puts each field error under its field, the first one per field', () => {
    const error = problem(ApiProblemDetailsCode.Validation_failed, 400, [
      { field: 'taxName', code: ApiFieldErrorCode.Profile_tax_name_invalid },
      { field: 'taxName', code: ApiFieldErrorCode.Profile_too_long },
      { field: 'TaxRate', code: ApiFieldErrorCode.Profile_tax_rate_invalid },
      { field: 'timeZoneId', code: ApiFieldErrorCode.Profile_time_zone_invalid },
    ]);

    expect(toTaxAndTimeZoneError(error)).toEqual({
      kind: 'fields',
      taxName: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_name_invalid],
      taxRate: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_rate_invalid],
      timeZoneId: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_time_zone_invalid],
    });
  });

  it('shows only the known fields and ignores the others', () => {
    const error = problem(ApiProblemDetailsCode.Validation_failed, 400, [
      { field: 'version', code: ApiFieldErrorCode.Validation_failed },
      { field: 'taxRate', code: ApiFieldErrorCode.Profile_tax_rate_required },
    ]);

    expect(toTaxAndTimeZoneError(error)).toEqual({
      kind: 'fields',
      taxRate: 'Add a tax rate.',
    });
  });

  it('shows validation.failed with no known field as a form message without Try again', () => {
    const error = problem(ApiProblemDetailsCode.Validation_failed, 400, [
      { field: 'version', code: ApiFieldErrorCode.Validation_failed },
    ]);

    expect(toTaxAndTimeZoneError(error)).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
      canRetry: false,
    });
  });

  it('turns 409 into the conflict with its existing text', () => {
    expect(
      toTaxAndTimeZoneError(problem(ApiProblemDetailsCode.Resource_changed_elsewhere, 409)),
    ).toEqual({
      kind: 'conflict',
      message: 'This was changed on another device. Reload to see the latest.',
    });
  });

  it.each([
    ['no connection', new SwaggerException('', 0, '', {}, null)],
    ['a proxy error with no body', new SwaggerException('', 502, '<html>', {}, null)],
    ['server.unexpected', problem(ApiProblemDetailsCode.Server_unexpected, 500)],
    ['something unknown', new Error('boom')],
  ])('shows "Couldn\'t save" with Try again for %s', (_, error) => {
    expect(toTaxAndTimeZoneError(error)).toEqual({
      kind: 'form',
      message: COULD_NOT_SAVE_MESSAGE,
      canRetry: true,
    });
  });

  it('shows the existing rate limit text with Try again for 429', () => {
    expect(toTaxAndTimeZoneError(problem(ApiProblemDetailsCode.Rate_limit_exceeded, 429))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
      canRetry: true,
    });
  });

  it('shows the text of resource.not_found without Try again', () => {
    expect(toTaxAndTimeZoneError(problem(ApiProblemDetailsCode.Resource_not_found, 404))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Resource_not_found],
      canRetry: false,
    });
  });
});
