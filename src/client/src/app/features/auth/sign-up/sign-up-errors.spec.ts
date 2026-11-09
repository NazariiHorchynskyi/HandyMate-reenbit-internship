import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
} from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { toSignUpError } from './sign-up-errors';

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('toSignUpError', () => {
  it('puts an email error from the server under Email', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'email', code: 'auth.email_invalid' },
    ]);

    expect(toSignUpError(error)).toEqual({
      kind: 'fields',
      email: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_email_invalid],
    });
  });

  it('puts a password error from the server under Password', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'password', code: 'auth.password_too_weak' },
    ]);

    expect(toSignUpError(error)).toEqual({
      kind: 'fields',
      password: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
    });
  });

  it('keeps both fields and matches the field name without case', () => {
    const error = problem(400, 'validation.failed', [
      { field: 'Email', code: 'auth.email_invalid' },
      { field: 'password', code: 'auth.password_too_weak' },
    ]);

    expect(toSignUpError(error)).toEqual({
      kind: 'fields',
      email: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_email_invalid],
      password: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
    });
  });

  it.each([
    ['no field list', undefined],
    ['an empty field list', []],
    ['only unknown fields', [{ field: 'timeZoneId', code: 'validation.failed' }]],
  ])('shows a form message for validation.failed with %s', (_, errors) => {
    expect(toSignUpError(problem(400, 'validation.failed', errors))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it('puts the generic D6 message under Email when the email is in use', () => {
    const result = toSignUpError(problem(400, 'auth.sign_up_failed'));

    expect(result).toEqual({
      kind: 'fields',
      email: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_sign_up_failed],
    });
    expect(JSON.stringify(result)).not.toMatch(/registered|already|exists/i);
  });

  it.each([
    [429, 'rate_limit.exceeded'],
    [500, 'server.unexpected'],
  ])('shows the message of the %s problem code', (status, code) => {
    expect(toSignUpError(problem(status, code))).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[code as ApiProblemDetailsCode],
    });
  });

  it('reports an unreachable server (status 0)', () => {
    const error = new SwaggerException('Unknown Error', 0, '', {}, null);

    expect(toSignUpError(error)).toEqual({ kind: 'form', message: NETWORK_ERROR_MESSAGE });
  });

  it.each([[new SwaggerException('Bad Gateway', 502, '', {}, null)], [new Error('boom')], [null]])(
    'falls back for %j',
    (error) => {
      expect(toSignUpError(error)).toEqual({ kind: 'form', message: FALLBACK_ERROR_MESSAGE });
    },
  );
});
