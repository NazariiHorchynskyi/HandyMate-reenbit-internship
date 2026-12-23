import {
  EMAIL_MAX_LENGTH,
  cleanAddress,
  cleanName,
  isValidEmail,
  normalizeEmail,
  normalizePhone,
  phonesToSend,
} from './contact-rules';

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
});

describe('normalizePhone (mirror of CompanyProfileRules.TryNormalizePhone)', () => {
  it.each([
    ['(555) 234-5678', '5552345678'],
    ['555-234-5678', '5552345678'],
    ['555.234.5678', '5552345678'],
    ['5552345678', '5552345678'],
    ['+1 555 234 5678', '5552345678'],
    ['1 (555) 234-5678', '5552345678'],
    ['  (555)234-5678  ', '5552345678'],
  ])('accepts %j as %s', (value, digits) => {
    expect(normalizePhone(value)).toBe(digits);
  });

  it.each([
    ['', 'empty'],
    ['555 234 567', '9 digits'],
    ['555 234 56789', '11 digits without a leading 1'],
    ['(155) 234-5678', 'area code starting with 1'],
    ['(055) 234-5678', 'area code starting with 0'],
    ['(555) 134-5678', 'exchange starting with 1'],
    ['(555) 034-5678', 'exchange starting with 0'],
    ['+2 555 234 5678', 'another country code'],
    ['555/234/5678', 'a sign the server does not remove'],
    ['555-CALL-NOW', 'letters'],
    ['٥٥٥٢٣٤٥٦٧٨', 'non-ASCII digits'],
  ])('rejects %j (%s)', (value) => {
    expect(normalizePhone(value)).toBeNull();
  });
});

describe('cleanAddress (mirror of CompanyProfileRules.CleanAddress)', () => {
  it('trims the ends and makes every run of whitespace one space', () => {
    expect(cleanAddress('  12  Main St,\t Apt   4 \n')).toBe('12 Main St, Apt 4');
  });

  it('turns curly quotes into straight ones', () => {
    expect(cleanAddress('Frank’s “Place” ‘B’')).toBe("Frank's \"Place\" 'B'");
  });

  it('leaves nothing for whitespace only', () => {
    expect(cleanAddress(' \t ')).toBe('');
  });
});

describe('phonesToSend', () => {
  it('sends the digits of the first phone, and of the second when it is not empty', () => {
    expect(phonesToSend({ phone1: '(512) 555-0147', phone2: '' })).toEqual(['5125550147']);
    expect(phonesToSend({ phone1: '512-555-0147', phone2: '+1 737 555 0100' })).toEqual([
      '5125550147',
      '7375550100',
    ]);
  });

  it('takes a list too: any length, in order, leaving out the empty entries', () => {
    expect(phonesToSend(['(512) 555-0147', '', '  ', '+1 737 555 0100', '512.555.0188'])).toEqual([
      '5125550147',
      '7375550100',
      '5125550188',
    ]);
    expect(phonesToSend([])).toEqual([]);
  });
});

describe('cleanName', () => {
  it('cleans like an address: curly quotes, trimmed ends, one space per run, a decomposed é composed', () => {
    expect(cleanName('  Mary   O’Brien \n')).toBe("Mary O'Brien");

    const decomposed = 'José';
    expect(decomposed).toHaveLength(5);
    expect(cleanName(decomposed)).toBe('José');
    expect(cleanName(decomposed)).toHaveLength(4);
  });
});
