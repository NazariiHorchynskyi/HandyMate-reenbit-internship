import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { CUSTOMER_NOT_FOUND_MESSAGE, duplicatePhoneMessage } from './customer-messages';

describe('customer messages', () => {
  it('has the agreed texts of the design for the codes the form shows, from the app list', () => {
    expect(errorMessageFor(ApiProblemDetailsCode.Customer_name_required)).toBe(
      'Add a customer name.',
    );
    expect(errorMessageFor(ApiProblemDetailsCode.Customer_email_invalid)).toBe(
      'Enter an email like name@example.com.',
    );
    expect(errorMessageFor(ApiProblemDetailsCode.Customer_phone_invalid)).toBe('Enter 10 digits.');
    expect(errorMessageFor(ApiProblemDetailsCode.Customer_other_label_required)).toBe(
      'Add a label.',
    );
    expect(errorMessageFor(ApiProblemDetailsCode.Customer_notes_too_long)).toBe(
      'Use up to 1,000 characters.',
    );
    expect(CUSTOMER_NOT_FOUND_MESSAGE).toBe('This customer no longer exists.');
  });

  it('has a text for the duplicate phone code, and names the existing Customer in the banner', () => {
    expect(errorMessageFor(ApiProblemDetailsCode.Customer_duplicate_phone).length).toBeGreaterThan(
      0,
    );
    expect(duplicatePhoneMessage('Ana Ruiz')).toBe('Ana Ruiz already has this phone number.');
  });
});
