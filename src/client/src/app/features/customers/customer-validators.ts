import {
  REQUIRED,
  ValidationError,
  applyEach,
  metadata,
  schema,
  validate,
} from '@angular/forms/signals';
import { formatPhone } from '../../shared/formatting/phone';
import { isValidEmail } from '../auth/shared/auth-validators';
import { cleanAddress } from '../company-profile/company-profile-validators';
import { normalizePhone } from '../onboarding/onboarding-validators';
import { CUSTOMER_CODE, CustomerCode, customerMessageFor } from './customer-messages';

/** Mirror `CustomerRules` of the server (Design Note 2.1-T2). */
export const CUSTOMER_NAME_MAX_LENGTH = 100;
export const CUSTOMER_EMAIL_MAX_LENGTH = 254;
export const CUSTOMER_ADDRESS_MAX_LENGTH = 250;
export const CUSTOMER_OTHER_LABEL_MAX_LENGTH = 20;
export const CUSTOMER_NOTES_MAX_LENGTH = 1000;
export const CUSTOMER_MAX_PHONES = 3;
export const CUSTOMER_MAX_ADDRESSES = 3;

/** The counter under the notes shows from this many characters (2.1-T1). */
export const CUSTOMER_NOTES_COUNTER_FROM = 900;

/** The four labels of an Address, in the order of the pills. */
export const ADDRESS_LABELS = ['Home', 'Rental', 'Work', 'Other'] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

export interface CustomerAddressModel {
  text: string;
  label: AddressLabel;
  /** The free label of `Other`; ignored for the other labels. */
  otherLabel: string;
}

/** The Customer form's model: what the user types. */
export interface CustomerModel {
  name: string;
  email: string;
  /** At least one row; empty rows are ignored. */
  phones: string[];
  /** At least one block; empty blocks are ignored. */
  addresses: CustomerAddressModel[];
  onSiteName: string;
  onSitePhone: string;
  notes: string;
}

/**
 * The `kind` of each error of this form. A `server` error carries the text the server returned for the field;
 * Signal Forms drops it on the next change of the field's value.
 */
export const CUSTOMER_ERROR = {
  nameRequired: 'customerNameRequired',
  nameTooLong: 'customerNameTooLong',
  nameInvalid: 'customerNameInvalid',
  emailRequired: 'customerEmailRequired',
  emailTooLong: 'customerEmailTooLong',
  emailInvalid: 'customerEmailInvalid',
  phoneInvalid: 'customerPhoneInvalid',
  addressRequired: 'customerAddressRequired',
  addressTooLong: 'customerAddressTooLong',
  addressInvalid: 'customerAddressInvalid',
  otherLabelRequired: 'customerOtherLabelRequired',
  otherLabelTooLong: 'customerOtherLabelTooLong',
  otherLabelInvalid: 'customerOtherLabelInvalid',
  notesTooLong: 'customerNotesTooLong',
  server: 'server',
} as const;

/** The form of a new Customer: no values, one phone row and one Home block. */
export function emptyCustomerModel(): CustomerModel {
  return {
    name: '',
    email: '',
    phones: [''],
    addresses: [{ text: '', label: 'Home', otherLabel: '' }],
    onSiteName: '',
    onSitePhone: '',
    notes: '',
  };
}

/** The phone as the form shows a saved one: `(555) 234-5678`. */
export function phoneForForm(value: string | null | undefined): string {
  return formatPhone(value ?? '');
}

/**
 * Mirrors the server's cleaning of a Name: like an address (`cleanAddress`: curly quotes, trimmed ends, one space per
 * run of whitespace), then the composed Unicode form (NFC), so an `é` typed on a Mac counts as one letter.
 */
export function cleanName(value: string): string {
  return cleanAddress(value).normalize('NFC');
}

// `char.IsLetter` of .NET is the Unicode letter categories, `\p{L}`.
const NAME_PATTERN = /^[\p{L} '.-]+$/u;
const LETTER_PATTERN = /\p{L}/u;
// `char.IsDigit` of .NET is `\p{Nd}`. The signs are the Company's `. , ' " & / ( ) ! -` and `#`.
const ADDRESS_PATTERN = /^[\p{L}\p{Nd} .,'"&/()!#-]*$/u;

function error(kind: string, code: CustomerCode): ValidationError.WithoutFieldTree {
  return { kind, message: customerMessageFor(code) };
}

/** A name that must be there: required, up to 100, letters, space and `- ' .`, with at least one letter. */
export function nameErrors(value: string): ValidationError.WithoutFieldTree[] {
  const name = cleanName(value);
  if (name.length === 0) {
    return [error(CUSTOMER_ERROR.nameRequired, CUSTOMER_CODE.nameRequired)];
  }
  return nameShapeErrors(name);
}

/** The On-site contact's name: the same rules, but it may be empty. */
export function onSiteNameErrors(value: string): ValidationError.WithoutFieldTree[] {
  const name = cleanName(value);
  return name.length === 0 ? [] : nameShapeErrors(name);
}

/** As on the server, a name that breaks both rules has both errors, the length first. */
function nameShapeErrors(name: string): ValidationError.WithoutFieldTree[] {
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (name.length > CUSTOMER_NAME_MAX_LENGTH) {
    errors.push(error(CUSTOMER_ERROR.nameTooLong, CUSTOMER_CODE.tooLong));
  }
  if (!NAME_PATTERN.test(name) || !LETTER_PATTERN.test(name)) {
    errors.push(error(CUSTOMER_ERROR.nameInvalid, CUSTOMER_CODE.nameInvalid));
  }
  return errors;
}

/** The Email: required (the text for an empty one is `customer.email_required`), up to 254, a valid format. */
export function customerEmailErrors(value: string): ValidationError.WithoutFieldTree[] {
  const email = value.trim();
  if (email.length === 0) {
    return [error(CUSTOMER_ERROR.emailRequired, CUSTOMER_CODE.emailRequired)];
  }
  if (email.length > CUSTOMER_EMAIL_MAX_LENGTH) {
    return [error(CUSTOMER_ERROR.emailTooLong, CUSTOMER_CODE.tooLong)];
  }
  return isValidEmail(email)
    ? []
    : [error(CUSTOMER_ERROR.emailInvalid, CUSTOMER_CODE.emailInvalid)];
}

/** A phone row (and the On-site phone): an empty one is ignored, a typed one must be a valid 10-digit number. */
export function customerPhoneErrors(value: string): ValidationError.WithoutFieldTree[] {
  const phone = value.trim();
  return phone.length === 0 || normalizePhone(phone) !== null
    ? []
    : [error(CUSTOMER_ERROR.phoneInvalid, CUSTOMER_CODE.phoneInvalid)];
}

/**
 * A block with no address text and no typed `Other` label is empty and ignored. A typed label with no address is
 * not empty: the address is missing.
 */
export function addressIsEmpty(address: CustomerAddressModel): boolean {
  return (
    cleanAddress(address.text).length === 0 &&
    (address.label !== 'Other' || cleanAddress(address.otherLabel).length === 0)
  );
}

/** The text of an Address block: required when the block is not empty, up to 250, letters, digits and the signs. */
export function addressTextErrors(
  address: CustomerAddressModel,
): ValidationError.WithoutFieldTree[] {
  if (addressIsEmpty(address)) {
    return [];
  }
  const text = cleanAddress(address.text);
  if (text.length === 0) {
    return [error(CUSTOMER_ERROR.addressRequired, CUSTOMER_CODE.addressRequired)];
  }
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (text.length > CUSTOMER_ADDRESS_MAX_LENGTH) {
    errors.push(error(CUSTOMER_ERROR.addressTooLong, CUSTOMER_CODE.tooLong));
  }
  if (!ADDRESS_PATTERN.test(text)) {
    errors.push(error(CUSTOMER_ERROR.addressInvalid, CUSTOMER_CODE.addressInvalid));
  }
  return errors;
}

/** The `Other` label of a block that is not empty: required, up to 20, the characters of an address. */
export function otherLabelErrors(
  address: CustomerAddressModel,
): ValidationError.WithoutFieldTree[] {
  if (address.label !== 'Other' || addressIsEmpty(address)) {
    return [];
  }
  const label = cleanAddress(address.otherLabel);
  if (label.length === 0) {
    return [error(CUSTOMER_ERROR.otherLabelRequired, CUSTOMER_CODE.otherLabelRequired)];
  }
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (label.length > CUSTOMER_OTHER_LABEL_MAX_LENGTH) {
    errors.push(error(CUSTOMER_ERROR.otherLabelTooLong, CUSTOMER_CODE.tooLong));
  }
  if (!ADDRESS_PATTERN.test(label)) {
    errors.push(error(CUSTOMER_ERROR.otherLabelInvalid, CUSTOMER_CODE.addressInvalid));
  }
  return errors;
}

/**
 * The notes: up to 1,000 characters counted by `string.length` (the units .NET counts), after the ends are trimmed.
 * They stay typeable past the limit: the error shows, nothing is cut.
 */
export function notesErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value.trim().length > CUSTOMER_NOTES_MAX_LENGTH
    ? [error(CUSTOMER_ERROR.notesTooLong, CUSTOMER_CODE.notesTooLong)]
    : [];
}

/** The client rules of the Customer form (mirror of the server rules), as a Signal Forms schema. */
export const customerSchema = schema<CustomerModel>((path) => {
  // Sets `required` on the inputs (the `*` is hidden from screen readers); the texts are the validators' below.
  metadata(path.name, REQUIRED, () => true);
  metadata(path.email, REQUIRED, () => true);
  validate(path.name, ({ value }) => nameErrors(value()));
  validate(path.email, ({ value }) => customerEmailErrors(value()));
  applyEach(path.phones, (phone) => {
    validate(phone, ({ value }) => customerPhoneErrors(value()));
  });
  applyEach(path.addresses, (address) => {
    validate(address.text, ({ value, valueOf }) =>
      addressTextErrors({
        text: value(),
        label: valueOf(address.label),
        otherLabel: valueOf(address.otherLabel),
      }),
    );
    validate(address.otherLabel, ({ value, valueOf }) =>
      otherLabelErrors({
        text: valueOf(address.text),
        label: valueOf(address.label),
        otherLabel: value(),
      }),
    );
  });
  validate(path.onSiteName, ({ value }) => onSiteNameErrors(value()));
  validate(path.onSitePhone, ({ value }) => customerPhoneErrors(value()));
  validate(path.notes, ({ value }) => notesErrors(value()));
});
