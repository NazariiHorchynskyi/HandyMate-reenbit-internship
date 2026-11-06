import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_TOO_LONG_MESSAGE,
  SignUpModel,
  checkPasswordRules,
  emailErrors,
  errorMessages,
  isStrongPassword,
  isValidEmail,
  normalizeEmail,
  passwordErrors,
  signUpSchema,
} from './sign-up-validators';

function kinds(errors: readonly { kind: string }[]): string[] {
  return errors.map((error) => error.kind);
}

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

  it('gives an invalid email one error with its words', () => {
    expect(emailErrors('frank@')).toEqual([
      { kind: 'emailInvalid', message: 'Enter an email like name@example.com.' },
    ]);
    expect(emailErrors('frank@x.com')).toEqual([]);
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
    expect(passwordErrors(atLimit + 'a')).toEqual([
      { kind: 'passwordTooLong', message: PASSWORD_TOO_LONG_MESSAGE },
    ]);
  });

  it.each([
    ['', { length: false, capital: false, digit: false }],
    ['abc', { length: false, capital: false, digit: false }],
    ['Abc1', { length: false, capital: true, digit: true }],
    ['abcdefg1', { length: true, capital: false, digit: true }],
    ['Abcdefgh', { length: true, capital: true, digit: false }],
    ['Ábcdefg1', { length: true, capital: false, digit: true }],
    ['Abcdefg1', { length: true, capital: true, digit: true }],
  ])('checks each rule of %j on its own', (password, rules) => {
    expect(checkPasswordRules(password)).toEqual(rules);
  });

  it.each([
    ['abc', ['passwordTooShort', 'passwordNoCapital', 'passwordNoDigit']],
    ['abcdefg1', ['passwordNoCapital']],
    ['Abcdefgh', ['passwordNoDigit']],
    ['Abc1', ['passwordTooShort']],
    ['Abcdefg1', []],
  ])('gives %j one error per unmet rule', (password, expected) => {
    expect(kinds(passwordErrors(password))).toEqual(expected);
  });
});

describe('errorMessages', () => {
  it('lists the words of each error in order and skips errors without words', () => {
    expect(
      errorMessages([
        { kind: 'passwordTooShort', message: 'Use at least 8 characters.' },
        { kind: 'unknown' },
        { kind: 'passwordNoDigit', message: 'Add a digit (0–9).' },
      ]),
    ).toEqual(['Use at least 8 characters.', 'Add a digit (0–9).']);
    expect(errorMessages([])).toEqual([]);
  });
});

describe('signUpSchema', () => {
  function signUpForm(value: SignUpModel) {
    const model = signal(value);
    return { model, form: form(model, signUpSchema, { injector: TestBed.inject(Injector) }) };
  }

  it('puts the email and password errors on their fields', () => {
    const { form } = signUpForm({ email: 'frank@', password: 'abcdefgh' });

    expect(kinds(form.email().errors())).toEqual(['emailInvalid']);
    expect(kinds(form.password().errors())).toEqual(['passwordNoCapital', 'passwordNoDigit']);
    expect(form().invalid()).toBe(true);
  });

  it('follows the model as it changes', () => {
    const { model, form } = signUpForm({ email: 'frank@', password: 'abc' });

    model.set({ email: ' frank@x.com ', password: 'Abcdefg1' });

    expect(form.email().errors()).toEqual([]);
    expect(form.password().errors()).toEqual([]);
    expect(form().valid()).toBe(true);
  });
});
