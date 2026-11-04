import { FormControl } from '@angular/forms';
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_TOO_LONG_MESSAGE,
  emailValidator,
  fieldErrorMessage,
  isStrongPassword,
  isValidEmail,
  normalizeEmail,
  passwordValidator,
} from './sign-up-validators';

describe('email rule', () => {
  it.each(['frank@x.com', ' frank@x.com ', 'frank.miller+hvac@franks-hvac.co.uk'])(
    'accepts %j',
    (email) => {
      expect(isValidEmail(email)).toBe(true);
    },
  );

  it.each(['', '   ', 'frank@', 'frank', '@x.com', 'frank@x', 'frank @x.com', 'frank@@x.com'])(
    'refuses %j',
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );

  it('allows 256 characters and refuses more', () => {
    const domain = '@example.com';
    const atLimit = 'a'.repeat(EMAIL_MAX_LENGTH - domain.length) + domain;

    expect(isValidEmail(atLimit)).toBe(true);
    expect(isValidEmail('a' + atLimit)).toBe(false);
  });

  it('trims the spaces around the email', () => {
    expect(normalizeEmail(' frank@x.com ')).toBe('frank@x.com');
  });

  it('sets emailInvalid on a control', () => {
    expect(new FormControl('frank@', emailValidator).errors).toEqual({ emailInvalid: true });
    expect(new FormControl('frank@x.com', emailValidator).errors).toBeNull();
  });
});

describe('password rule (D2)', () => {
  it.each(['Abcdefg1', 'PASSWORD1', 'a1B ! long phrase'])('accepts %j', (password) => {
    expect(isStrongPassword(password)).toBe(true);
  });

  it.each([
    ['too short', 'Abcdef1'],
    ['no capital letter', 'abcdefg1'],
    ['no digit', 'Abcdefgh'],
    ['only lowercase letters', 'abcdefgh'],
    ['a non-ASCII capital only', 'Ábcdefg1'],
    ['empty', ''],
  ])('refuses a password that is %s', (_, password) => {
    expect(isStrongPassword(password)).toBe(false);
  });

  it('allows 128 characters and refuses more', () => {
    const atLimit = 'A1' + 'a'.repeat(PASSWORD_MAX_LENGTH - 2);

    expect(isStrongPassword(atLimit)).toBe(true);
    expect(new FormControl(atLimit + 'a', passwordValidator).errors).toEqual({
      passwordTooLong: true,
    });
  });

  it('sets passwordTooWeak on a control', () => {
    expect(new FormControl('abcdefgh', passwordValidator).errors).toEqual({
      passwordTooWeak: true,
    });
    expect(new FormControl('Abcdefg1', passwordValidator).errors).toBeNull();
  });
});

describe('fieldErrorMessage', () => {
  it.each([
    [null, null],
    [{ emailInvalid: true }, 'Enter an email like name@example.com.'],
    [{ passwordTooWeak: true }, 'Use at least 8 characters, with a capital letter and a digit.'],
    [{ passwordTooLong: true }, PASSWORD_TOO_LONG_MESSAGE],
    [{ server: 'Text from the server.', emailInvalid: true }, 'Text from the server.'],
    [{ unknown: true }, null],
  ])('maps %j to %j', (errors, message) => {
    expect(fieldErrorMessage(errors)).toBe(message);
  });
});
