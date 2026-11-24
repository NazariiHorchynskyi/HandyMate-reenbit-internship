import { EMAIL_MAX_LENGTH, emailErrors, isValidEmail, normalizeEmail } from './auth-validators';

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
