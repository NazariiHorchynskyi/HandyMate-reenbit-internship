import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../api/generated/api-client';
import { toChangePasswordError } from './change-password-errors';

function problem(code: string, errors?: unknown) {
  return { type: 't', title: 'x', status: 400, code, errors };
}

describe('toChangePasswordError', () => {
  it('puts each known field error under its field', () => {
    const result = toChangePasswordError(
      problem(ApiProblemDetailsCode.Validation_failed, [
        { field: 'currentPassword', code: ApiProblemDetailsCode.Auth_current_password_wrong },
        { field: 'NewPassword', code: ApiProblemDetailsCode.Auth_password_too_weak },
      ]),
    );

    expect(result).toEqual({
      kind: 'fields',
      fields: {
        currentPassword: 'Wrong current password.',
        newPassword: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
      },
    });
  });

  it('shows validation.failed with no known field as a form message', () => {
    expect(
      toChangePasswordError(
        problem(ApiProblemDetailsCode.Validation_failed, [{ field: 'other', code: 'x' }]),
      ),
    ).toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    });
  });

  it.each([
    [
      problem(ApiProblemDetailsCode.Rate_limit_exceeded),
      ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    ],
    [
      problem(ApiProblemDetailsCode.Server_unexpected),
      ERROR_MESSAGES[ApiProblemDetailsCode.Server_unexpected],
    ],
    [new SwaggerException('x', 0, '', {}, null), NETWORK_ERROR_MESSAGE],
  ])('shows any other failure as a form message (%#)', (error, message) => {
    expect(toChangePasswordError(error)).toEqual({ kind: 'form', message });
  });
});
