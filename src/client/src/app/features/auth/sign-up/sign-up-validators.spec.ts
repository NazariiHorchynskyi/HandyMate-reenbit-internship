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
