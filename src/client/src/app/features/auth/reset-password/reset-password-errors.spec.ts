import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
} from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { toResetPasswordError } from './reset-password-errors';

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('toResetPasswordError', () => {
  it('puts the weak-password text under the field', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'newPassword', code: 'auth.password_too_weak' },
    ]);

    expect(toResetPasswordError(error)).toEqual({
      kind: 'fields',
      newPassword: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
    });
  });

  it('matches the field name without case', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'NewPassword', code: 'auth.password_too_weak' },
    ]);

    expect(toResetPasswordError(error).kind).toBe('fields');
  });

  it('says the link expired for auth.reset_link_invalid', () => {
    expect(toResetPasswordError(problem(400, 'auth.reset_link_invalid'))).toEqual({
      kind: 'invalid',
    });
  });

  it.each([
    ['no field list', undefined],
    ['an empty field list', []],
    ['only unknown fields', [{ field: 'token', code: 'validation.failed' }]],
  ])('shows a form message for validation.failed with %s', (_, errors) => {
    expect(toResetPasswordError(problem(400, 'validation.failed', errors))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it.each([
    [429, 'rate_limit.exceeded'],
    [500, 'server.unexpected'],
  ])('shows the message of the %s problem code', (status, code) => {
    expect(toResetPasswordError(problem(status, code))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[code as ApiProblemDetailsCode],
    });
  });

  it('reports an unreachable server (status 0)', () => {
    const error = new SwaggerException('Unknown Error', 0, '', {}, null);

    expect(toResetPasswordError(error)).toEqual({ kind: 'form', message: NETWORK_ERROR_MESSAGE });
  });

  it.each([[new SwaggerException('Bad Gateway', 502, '', {}, null)], [new Error('boom')], [null]])(
    'falls back for %j',
    (error) => {
      expect(toResetPasswordError(error)).toEqual({
        kind: 'form',
        message: FALLBACK_ERROR_MESSAGE,
      });
    },
  );
});
