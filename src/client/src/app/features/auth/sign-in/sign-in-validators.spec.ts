import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { SignInModel, passwordRequiredErrors, signInSchema } from './sign-in-validators';

function kinds(errors: readonly { kind: string }[]): string[] {
  return errors.map((error) => error.kind);
}

describe('password rule (sign-in)', () => {
  it('refuses only an empty password, with its words', () => {
    expect(passwordRequiredErrors('')).toEqual([
      { kind: 'passwordRequired', message: 'Password is required.' },
    ]);
  });

  // No D2 rule: too short, no capital letter, no digit, only spaces and very long passwords all go to the server.
  it.each(['a', 'abc', 'abcdefgh', '   ', 'A1' + 'a'.repeat(200)])('accepts %j', (password) => {
    expect(passwordRequiredErrors(password)).toEqual([]);
  });
});

describe('signInSchema', () => {
  function signInForm(value: SignInModel) {
    const model = signal(value);
    return { model, form: form(model, signInSchema, { injector: TestBed.inject(Injector) }) };
  }

  it('puts the email and password errors on their fields', () => {
    const { form } = signInForm({ email: 'frank@', password: '' });

    expect(kinds(form.email().errors())).toEqual(['emailInvalid']);
    expect(kinds(form.password().errors())).toEqual(['passwordRequired']);
    expect(form().invalid()).toBe(true);
  });

  it('accepts a short password that sign-up would refuse', () => {
    const { form } = signInForm({ email: 'frank@x.com', password: 'abc' });

    expect(form().valid()).toBe(true);
  });

  it('follows the model as it changes', () => {
    const { model, form } = signInForm({ email: '', password: '' });

    model.set({ email: ' frank@x.com ', password: 'secret' });

    expect(form.email().errors()).toEqual([]);
    expect(form.password().errors()).toEqual([]);
    expect(form().valid()).toBe(true);
  });
});
