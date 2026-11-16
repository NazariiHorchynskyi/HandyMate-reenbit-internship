import { currentPasswordErrors, newPasswordErrors } from './change-password-validators';

function kinds(errors: readonly { kind: string }[]): string[] {
  return errors.map((error) => error.kind);
}

describe('change password rules', () => {
  it('refuses an empty current password with the server text', () => {
    expect(currentPasswordErrors('')).toEqual([
      { kind: 'currentPasswordEmpty', message: 'Wrong current password.' },
    ]);
    expect(currentPasswordErrors(' ')).toEqual([]);
    expect(currentPasswordErrors('anything')).toEqual([]);
  });

  it.each([
    ['abc', ['passwordTooShort', 'passwordNoCapital', 'passwordNoDigit']],
    ['abcdefg1', ['passwordNoCapital']],
    ['NewPassword2', []],
  ])('gives the new password %j one error per broken D2 rule', (password, expected) => {
    expect(kinds(newPasswordErrors(password, 'Password1'))).toEqual(expected);
  });

  it('refuses a new password equal to the current one', () => {
    expect(newPasswordErrors('Password1', 'Password1')).toEqual([
      {
        kind: 'passwordUnchanged',
        message: 'The new password must be different from the current one.',
      },
    ]);
  });

  it('accepts a new password that differs from the current one only in case, as the server does', () => {
    expect(newPasswordErrors('PASSWORD1', 'Password1')).toEqual([]);
  });

  it('gives a weak new password equal to the current one only the D2 errors', () => {
    expect(kinds(newPasswordErrors('abc', 'abc'))).toEqual([
      'passwordTooShort',
      'passwordNoCapital',
      'passwordNoDigit',
    ]);
  });
});
