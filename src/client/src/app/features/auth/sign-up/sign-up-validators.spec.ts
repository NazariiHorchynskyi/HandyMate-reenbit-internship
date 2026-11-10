import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_TOO_LONG_MESSAGE,
  SignUpModel,
  checkPasswordRules,
  isStrongPassword,
  passwordErrors,
  signUpSchema,
} from './sign-up-validators';

function kinds(errors: readonly { kind: string }[]): string[] {
  return errors.map((error) => error.kind);
}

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
