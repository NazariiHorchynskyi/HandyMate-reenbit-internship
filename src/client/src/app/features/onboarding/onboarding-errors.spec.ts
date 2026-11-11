import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
} from '../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../api/generated/api-client';
import { toOnboardingError } from './onboarding-errors';

function problem(status: number, code: string, errors?: unknown) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('toOnboardingError', () => {
  it('puts each field error under its field', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'businessName', code: 'profile.too_long' },
      { field: 'phone', code: 'profile.phone_invalid' },
    ]);

    expect(toOnboardingError(error)).toEqual({
      kind: 'fields',
      businessName: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
      phone: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
    });
  });

  it('keeps the first error of a field and compares the field name without case', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'Phone', code: 'profile.phone_required' },
      { field: 'phone', code: 'profile.phone_invalid' },
    ]);

    expect(toOnboardingError(error)).toEqual({
      kind: 'fields',
      phone: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_required],
    });
  });

  it('shows validation.failed without a known field as a form message', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'address', code: 'profile.too_long' },
    ]);

    expect(toOnboardingError(error)).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it.each([
    [404, 'resource.not_found'],
    [409, 'resource.changed_elsewhere'],
    [500, 'server.unexpected'],
  ])('shows %s %s as a form message', (status, code) => {
    expect(toOnboardingError(problem(status, code))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[code as ApiProblemDetailsCode],
    });
  });

  it('shows a lost connection as a form message', () => {
    expect(toOnboardingError(new SwaggerException('x', 0, '', {}, null))).toEqual({
      kind: 'form',
      message: NETWORK_ERROR_MESSAGE,
    });
  });

  it('shows anything else as the fallback form message', () => {
    expect(toOnboardingError(new Error('x'))).toEqual({
      kind: 'form',
      message: FALLBACK_ERROR_MESSAGE,
    });
  });
});
