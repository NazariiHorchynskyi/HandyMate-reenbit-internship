import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { SignUpModel, signUpSchema } from './sign-up-validators';

function kinds(errors: readonly { kind: string }[]): string[] {
  return errors.map((error) => error.kind);
}

describe('signUpSchema', () => {
  function signUpForm(value: SignUpModel) {
    const model = signal(value);
    return { model, form: form(model, signUpSchema, { injector: TestBed.inject(Injector) }) };
  }

  it('puts the email and password errors on their fields', () => {
    const { form } = signUpForm({
      email: 'frank@',
      password: 'abcdefgh',
      confirmPassword: 'abcdefgh',
    });

    expect(kinds(form.email().errors())).toEqual(['emailInvalid']);
    expect(kinds(form.password().errors())).toEqual(['passwordNoCapital', 'passwordNoDigit']);
    expect(form().invalid()).toBe(true);
  });

  it('follows the model as it changes', () => {
    const { model, form } = signUpForm({ email: 'frank@', password: 'abc', confirmPassword: '' });

    model.set({ email: ' frank@x.com ', password: 'Abcdefg1', confirmPassword: 'Abcdefg1' });

    expect(form.email().errors()).toEqual([]);
    expect(form.password().errors()).toEqual([]);
    expect(form.confirmPassword().errors()).toEqual([]);
    expect(form().valid()).toBe(true);
  });

  it('puts a mismatch on Confirm password only', () => {
    const { form } = signUpForm({
      email: 'frank@x.com',
      password: 'Abcdefg1',
      confirmPassword: 'Abcdefg2',
    });

    expect(kinds(form.confirmPassword().errors())).toEqual(['passwordMismatch']);
    expect(form.password().errors()).toEqual([]);
    expect(form().invalid()).toBe(true);
  });

  it('checks the confirmation again when the password changes', () => {
    const { model, form } = signUpForm({
      email: 'frank@x.com',
      password: 'Abcdefg1',
      confirmPassword: 'Abcdefg1',
    });

    model.update((value) => ({ ...value, password: 'Abcdefg12' }));
    expect(kinds(form.confirmPassword().errors())).toEqual(['passwordMismatch']);

    model.update((value) => ({ ...value, password: 'Abcdefg1' }));
    expect(form.confirmPassword().errors()).toEqual([]);
  });
});
