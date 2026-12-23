import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import {
  BUSINESS_NAME_MAX_LENGTH,
  ONBOARDING_ERROR,
  businessNameErrors,
  cleanBusinessName,
  phoneErrors,
} from './onboarding-validators';

describe('businessNameErrors', () => {
  it('requires a name, with the server text', () => {
    expect(businessNameErrors('   ').map((error) => error.message)).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_business_name_required],
    ]);
  });

  it(`accepts up to ${BUSINESS_NAME_MAX_LENGTH} characters, counted after trimming`, () => {
    expect(businessNameErrors(` ${'a'.repeat(BUSINESS_NAME_MAX_LENGTH)} `)).toEqual([]);
  });

  it('rejects a longer name, with the server text', () => {
    expect(
      businessNameErrors('a'.repeat(BUSINESS_NAME_MAX_LENGTH + 1)).map((error) => error.message),
    ).toEqual([ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long]]);
  });

  // The same examples as in the server's CompanyProfileValidatorTests.
  it.each([
    'Ace Plumbing',
    '3M Property',
    'Joe’s Plumbing',
    '"Oak" Rentals (North) / B&B!',
    'A-1, Inc.',
    'Ace — Plumbing', // a long dash: a phone keyboard makes it of "--"
    'Ace – Plumbing',
  ])('accepts %j', (name) => {
    expect(businessNameErrors(name)).toEqual([]);
  });

  it.each([
    'Плитка',
    'Ace \u0410', // a Cyrillic letter that looks like a Latin A
    'Ace #1',
    'Ace @ Home',
    'Ace: Home',
    'Ace; Home',
    'Ace 🙂',
    '3×4',
    "Jose\u0301's Tile", // an accented letter: Latin letters are A-Z only
    'Peña & Søn',
  ])('rejects %j with the text that lists the signs (BUG-038)', (name) => {
    expect(businessNameErrors(name).map((error) => error.message)).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_business_name_invalid],
    ]);
  });

  it.each(['-', '&', '. !'])('asks for a letter or a number in %j', (name) => {
    expect(businessNameErrors(name)).toEqual([
      {
        kind: ONBOARDING_ERROR.businessNameNoLetter,
        message: 'Add at least one letter or number.',
      },
    ]);
  });

  it('gives both errors, the length first, to a name that breaks both rules', () => {
    expect(
      businessNameErrors(`${'a'.repeat(BUSINESS_NAME_MAX_LENGTH)}#`).map((error) => error.message),
    ).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_business_name_invalid],
    ]);
  });
});

describe('cleanBusinessName', () => {
  it('makes curly quotes straight, collapses the spaces and joins an accent to its letter', () => {
    expect(cleanBusinessName('  Joe’s   Plumbing ')).toBe("Joe's Plumbing");
    expect(cleanBusinessName('Jose\u0301')).toBe('Jos\u00e9');
    expect(cleanBusinessName('Ace — Plumbing – Austin')).toBe('Ace - Plumbing - Austin');
  });
});

describe('phoneErrors', () => {
  it('requires a phone with the Story 1.5 text', () => {
    expect(phoneErrors(' ').map((error) => error.message)).toEqual(['Add your phone number.']);
  });

  it('rejects a number that is not a US phone, with the server text', () => {
    expect(phoneErrors('123').map((error) => error.message)).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
    ]);
  });

  it('rejects 10 digits that are not a US number with "Enter a valid US phone number." (bug #190)', () => {
    expect(phoneErrors('1111111111').map((error) => error.message)).toEqual([
      'Enter a valid US phone number.',
    ]);
  });

  it('accepts a valid number', () => {
    expect(phoneErrors('(555) 234-5678')).toEqual([]);
  });
});
