import { errorMessageFor } from '../../api/error-messages';

/**
 * The `customer.*` codes of the API (Design Note 2.1-T2, `CustomerErrorCodes`), as plain strings.
 *
 * Phase A of 2.1-T3 is built before the generated client has them, so the codes and their texts live here. When the
 * generated `ApiProblemDetailsCode` has them, this file goes: the texts move to `api/error-messages.ts` as they are.
 */
export const CUSTOMER_CODE = {
  nameRequired: 'customer.name_required',
  nameInvalid: 'customer.name_invalid',
  emailRequired: 'customer.email_required',
  emailInvalid: 'customer.email_invalid',
  phoneInvalid: 'customer.phone_invalid',
  tooManyPhones: 'customer.too_many_phones',
  tooManyAddresses: 'customer.too_many_addresses',
  addressRequired: 'customer.address_required',
  addressInvalid: 'customer.address_invalid',
  addressLabelRequired: 'customer.address_label_required',
  otherLabelRequired: 'customer.other_label_required',
  notesTooLong: 'customer.notes_too_long',
  tooLong: 'customer.too_long',
  /** `409` of 2.1-T3: another Customer of the Provider has one of the phones. */
  duplicatePhone: 'customer.duplicate_phone',
} as const;

export type CustomerCode = (typeof CUSTOMER_CODE)[keyof typeof CUSTOMER_CODE];

/**
 * The text of each code. The texts marked 2.1-T1 are those of the Customer form design; the others are the
 * proposals of the 2.1-T2 note. Customers never reuse the Company profile's phone, address or email texts: they carry
 * the profile's limits.
 */
export const CUSTOMER_MESSAGES: Readonly<Record<CustomerCode, string>> = {
  // 2.1-T1.
  [CUSTOMER_CODE.nameRequired]: 'Add a customer name.',
  [CUSTOMER_CODE.nameInvalid]: 'Use letters, spaces, hyphens, apostrophes or periods.',
  // 2.1-T1; the text for an empty Email is open (design note question 4): it changes here only.
  [CUSTOMER_CODE.emailRequired]: 'Enter an email like name@example.com.',
  [CUSTOMER_CODE.emailInvalid]: 'Enter an email like name@example.com.',
  [CUSTOMER_CODE.phoneInvalid]: 'Enter 10 digits.',
  [CUSTOMER_CODE.tooManyPhones]: 'You can add up to 3 phone numbers.',
  [CUSTOMER_CODE.tooManyAddresses]: 'You can add up to 3 addresses.',
  [CUSTOMER_CODE.addressRequired]: 'Add the address or remove this line.',
  [CUSTOMER_CODE.addressInvalid]:
    'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! - #',
  [CUSTOMER_CODE.addressLabelRequired]: 'Pick a label: Home, Rental, Work or Other.',
  // 2.1-T1.
  [CUSTOMER_CODE.otherLabelRequired]: 'Add a label.',
  [CUSTOMER_CODE.notesTooLong]: 'Use up to 1,000 characters.',
  [CUSTOMER_CODE.tooLong]: 'This is too long. Please shorten it.',
  // Never shown as it is: the form says "{name} already has this phone number." (`duplicatePhoneMessage`).
  [CUSTOMER_CODE.duplicatePhone]: 'Another customer already has this phone number.',
};

/** The banner when a Customer is gone (`404`), as the card says it (2.1-T1). */
export const CUSTOMER_NOT_FOUND_MESSAGE = 'This customer no longer exists.';

/** The banner when Reload cannot read the Customer. */
export const CUSTOMER_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** The amber banner under Phone (2.1-T1): the existing Customer's name is the one the server sent. */
export function duplicatePhoneMessage(name: string): string {
  return `${name} already has this phone number.`;
}

/** The text of a code: a `customer.*` text from here, any other code from the app's list. */
export function customerMessageFor(code: string | undefined): string {
  const messages: Readonly<Record<string, string | undefined>> = CUSTOMER_MESSAGES;
  return (code !== undefined ? messages[code] : undefined) ?? errorMessageFor(code);
}
