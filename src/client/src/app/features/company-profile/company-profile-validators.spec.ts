import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import {
  ADDRESS_MAX_LENGTH,
  COMPANY_EMAIL_MAX_LENGTH,
  COMPANY_PROFILE_ERROR,
  addressErrors,
  companyEmailErrors,
  isValidAddressText,
  secondPhoneErrors,
} from './company-profile-validators';

describe('isValidAddressText (mirror of CompanyProfileRules.IsValidAddressText)', () => {
  it.each([
    '1208 Oak St, Austin, TX 78704',
    `Frank's "A&B" (rear) 1/2 - Apt. 4!`,
    '12 Oak St, Apt #4; gate code: 1234',
    '',
  ])('accepts %j', (value) => {
    expect(isValidAddressText(value)).toBe(true);
  });

  it.each(['Café', 'Ñ', 'a@b', 'a_b', 'a’b'])('rejects %j', (value) => {
    expect(isValidAddressText(value)).toBe(false);
  });
});

describe('addressErrors', () => {
  it('accepts an empty address: it is optional', () => {
    expect(addressErrors('')).toEqual([]);
    expect(addressErrors('   ')).toEqual([]);
  });

  it(`accepts up to ${ADDRESS_MAX_LENGTH} characters, counted after cleaning`, () => {
    expect(addressErrors(`  ${'a'.repeat(ADDRESS_MAX_LENGTH)}  `)).toEqual([]);
    expect(addressErrors(`${'a  '.repeat(33)}a`)).toEqual([]);
  });

  it('refuses a longer address with the too-long text', () => {
    expect(addressErrors('a'.repeat(ADDRESS_MAX_LENGTH + 1))).toEqual([
      {
        kind: COMPANY_PROFILE_ERROR.addressTooLong,
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
      },
    ]);
  });

  it('refuses a sign the server does not allow with the address text', () => {
    expect(addressErrors('Apt @4').map((error) => error.message)).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid],
    ]);
  });

  it('gives both errors, the length first, to an address that breaks both rules', () => {
    expect(addressErrors('@'.repeat(ADDRESS_MAX_LENGTH + 1)).map((error) => error.kind)).toEqual([
      COMPANY_PROFILE_ERROR.addressTooLong,
      COMPANY_PROFILE_ERROR.addressInvalid,
    ]);
  });

  it('accepts curly quotes: they are cleaned to straight ones first', () => {
    expect(addressErrors('Frank’s Place')).toEqual([]);
  });
});

describe('companyEmailErrors', () => {
  it('accepts an empty email: it is optional', () => {
    expect(companyEmailErrors('')).toEqual([]);
    expect(companyEmailErrors('   ')).toEqual([]);
  });

  it('accepts an email with spaces around it', () => {
    expect(companyEmailErrors('  frank@franksheating.com ')).toEqual([]);
  });

  it.each(['abc', 'a@b', '@b.com', 'a b@c.com'])(
    'refuses %j with the profile email text',
    (value) => {
      expect(companyEmailErrors(value)).toEqual([
        {
          kind: COMPANY_PROFILE_ERROR.emailInvalid,
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_email_invalid],
        },
      ]);
    },
  );

  it(`accepts ${COMPANY_EMAIL_MAX_LENGTH} characters and refuses one more with the too-long text`, () => {
    const email = (length: number) => `${'a'.repeat(length - 6)}@b.com`;

    expect(companyEmailErrors(email(COMPANY_EMAIL_MAX_LENGTH))).toEqual([]);
    expect(companyEmailErrors(email(COMPANY_EMAIL_MAX_LENGTH + 1))).toEqual([
      {
        kind: COMPANY_PROFILE_ERROR.emailTooLong,
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
      },
    ]);
  });
});

describe('secondPhoneErrors', () => {
  it('ignores an empty row', () => {
    expect(secondPhoneErrors('')).toEqual([]);
    expect(secondPhoneErrors('  ')).toEqual([]);
  });

  it('checks a typed number as the first one', () => {
    expect(secondPhoneErrors('(512) 555-0147')).toEqual([]);
    expect(secondPhoneErrors('555').map((error) => error.message)).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
    ]);
  });
});
