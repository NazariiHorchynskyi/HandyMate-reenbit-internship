import { emailErrors } from './auth-validators';

describe('email rule', () => {
  it('gives an invalid email one error with its words', () => {
    expect(emailErrors('frank@')).toEqual([
      { kind: 'emailInvalid', message: 'Enter an email like name@example.com.' },
    ]);
    expect(emailErrors('frank@x.com')).toEqual([]);
  });
});
