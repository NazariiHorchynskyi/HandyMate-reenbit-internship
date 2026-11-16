import { ERROR_MESSAGES, FALLBACK_ERROR_MESSAGE } from '../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../api/generated/api-client';
import { toCompanyProfileError } from './company-profile-errors';

function problem(status: number, code: string, errors?: unknown) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('toCompanyProfileError', () => {
  it('puts each field error under its field: phones[0] and phones are the first phone, phones[1] the second', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'businessName', code: 'profile.too_long' },
      { field: 'phones', code: 'profile.phones_required' },
      { field: 'phones[1]', code: 'profile.phone_invalid' },
      { field: 'email', code: 'profile.email_invalid' },
      { field: 'logo', code: 'profile.logo_type_invalid' },
    ]);

    expect(toCompanyProfileError(error, 'profile')).toEqual({
      kind: 'fields',
      fields: {
        businessName: [ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long]],
        phone1: [ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phones_required]],
        phone2: [ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid]],
        email: [ERROR_MESSAGES[ApiProblemDetailsCode.Profile_email_invalid]],
        logo: [ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_type_invalid]],
      },
    });
  });

  it('keeps both address errors, in the order of the server, and drops a repeated text', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'address', code: 'profile.too_long' },
      { field: 'address', code: 'profile.address_invalid' },
      { field: 'address', code: 'profile.address_invalid' },
    ]);

    expect(toCompanyProfileError(error, 'profile')).toEqual({
      kind: 'fields',
      fields: {
        address: [
          ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
          ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid],
        ],
      },
    });
  });

  it('compares the field name without case', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'BusinessName', code: 'profile.business_name_required' },
      { field: 'Phones[0]', code: 'profile.phone_invalid' },
    ]);

    expect(toCompanyProfileError(error, 'profile')).toMatchObject({
      kind: 'fields',
      fields: { businessName: expect.any(Array), phone1: expect.any(Array) },
    });
  });

  it('shows validation.failed without a known field as a banner', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'nickname', code: 'profile.too_long' },
    ]);

    expect(toCompanyProfileError(error, 'profile')).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it.each(['profile', 'logo'] as const)('maps a 409 on the %s step to the conflict', (step) => {
    expect(toCompanyProfileError(problem(409, 'resource.changed_elsewhere'), step)).toEqual({
      kind: 'conflict',
    });
  });

  it('maps a 409 without a problem body to the conflict too', () => {
    expect(
      toCompanyProfileError(new SwaggerException('Conflict', 409, '', {}, null), 'profile'),
    ).toEqual({ kind: 'conflict' });
  });

  it('puts too many logo uploads (429) under the logo card', () => {
    expect(toCompanyProfileError(problem(429, 'rate_limit.exceeded'), 'logo')).toEqual({
      kind: 'logo',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
    expect(
      toCompanyProfileError(new SwaggerException('Too many', 429, '', {}, null), 'logo'),
    ).toEqual({
      kind: 'logo',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it('shows a 429 on the profile step as a banner', () => {
    expect(toCompanyProfileError(problem(429, 'rate_limit.exceeded'), 'profile')).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    });
  });

  it('maps status 0 (no connection) to the network error', () => {
    expect(toCompanyProfileError(new SwaggerException('Network', 0, '', {}, null), 'logo')).toEqual(
      { kind: 'network' },
    );
  });

  it('shows any other problem as a banner with the text of its code', () => {
    expect(toCompanyProfileError(problem(404, 'resource.not_found'), 'profile')).toEqual({
      kind: 'banner',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Resource_not_found],
    });
  });

  it('shows a server error (500) like a lost connection: the "Couldn\'t save" banner', () => {
    expect(toCompanyProfileError(problem(500, 'server.unexpected'), 'profile')).toEqual({
      kind: 'network',
    });
    expect(toCompanyProfileError(problem(500, 'server.unexpected'), 'logo')).toEqual({
      kind: 'network',
    });
  });

  it('shows a 5xx without a problem body (a proxy error) like a lost connection', () => {
    for (const status of [500, 502, 503, 504]) {
      expect(
        toCompanyProfileError(new SwaggerException('Down', status, '', {}, null), 'profile'),
      ).toEqual({ kind: 'network' });
    }
  });

  it('shows an unexpected status or anything else as the fallback text', () => {
    expect(
      toCompanyProfileError(new SwaggerException('Teapot', 418, '', {}, null), 'profile'),
    ).toEqual({ kind: 'banner', message: FALLBACK_ERROR_MESSAGE });
    expect(toCompanyProfileError(new Error('boom'), 'profile')).toEqual({
      kind: 'banner',
      message: FALLBACK_ERROR_MESSAGE,
    });
  });
});
