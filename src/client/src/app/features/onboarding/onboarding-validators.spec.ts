import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { BUSINESS_NAME_MAX_LENGTH, businessNameErrors, phoneErrors } from './onboarding-validators';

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
});

describe('phoneErrors', () => {
  it('requires a phone with the Story 1.5 text', () => {
    expect(phoneErrors(' ').map((error) => error.message)).toEqual(['Add your phone number']);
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
