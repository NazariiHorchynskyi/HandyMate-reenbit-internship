import { FALLBACK_ERROR_MESSAGE } from '../../api/error-messages';
import {
  CUSTOMER_CODE,
  CUSTOMER_MESSAGES,
  CUSTOMER_NOT_FOUND_MESSAGE,
  customerMessageFor,
  duplicatePhoneMessage,
} from './customer-messages';

describe('customer messages', () => {
  it('has the agreed texts of the design, and a text for every code, with the T2 code strings', () => {
    expect(CUSTOMER_MESSAGES[CUSTOMER_CODE.nameRequired]).toBe('Add a customer name.');
    expect(CUSTOMER_MESSAGES[CUSTOMER_CODE.emailInvalid]).toBe(
      'Enter an email like name@example.com.',
    );
    expect(CUSTOMER_MESSAGES[CUSTOMER_CODE.phoneInvalid]).toBe('Enter 10 digits.');
    expect(CUSTOMER_MESSAGES[CUSTOMER_CODE.otherLabelRequired]).toBe('Add a label.');
    expect(CUSTOMER_MESSAGES[CUSTOMER_CODE.notesTooLong]).toBe('Use up to 1,000 characters.');
    expect(CUSTOMER_NOT_FOUND_MESSAGE).toBe('This customer no longer exists.');

    for (const code of Object.values(CUSTOMER_CODE)) {
      expect(code.startsWith('customer.')).toBe(true);
      expect(CUSTOMER_MESSAGES[code].length).toBeGreaterThan(0);
    }
  });

  it('names the existing Customer in the duplicate banner, and finds a customer text, then an app text, then the fallback', () => {
    expect(duplicatePhoneMessage('Ana Ruiz')).toBe('Ana Ruiz already has this phone number.');

    expect(customerMessageFor('customer.phone_invalid')).toBe('Enter 10 digits.');
    expect(customerMessageFor('auth.email_invalid')).toBe('Enter an email like name@example.com.');
    expect(customerMessageFor('customer.nope')).toBe(FALLBACK_ERROR_MESSAGE);
    expect(customerMessageFor(undefined)).toBe(FALLBACK_ERROR_MESSAGE);
  });
});
