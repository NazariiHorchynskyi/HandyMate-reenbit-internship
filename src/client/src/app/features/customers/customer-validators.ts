import {
  REQUIRED,
  ValidationError,
  applyEach,
  metadata,
  schema,
  validate,
} from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { formatPhone } from '../../shared/formatting/phone';
import { isValidEmail } from '../auth/shared/auth-validators';
import { cleanAddress } from '../company-profile/company-profile-validators';
import { normalizePhone } from '../onboarding/onboarding-validators';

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

// `char.IsLetter` of .NET is the Unicode letter categories, `\p{L}`; an accent that did not combine into its letter is
// a mark, `\p{M}`. The server allows the digits 0-9 only. A Name has the Business name's signs `. , ' " & / ( ) ! -`
// (BA decision, 16.11), an Address and an Other label also `#`.
const NAME_PATTERN = /^[\p{L}\p{M}0-9 .,'"&/()!-]+$/u;
const LETTER_OR_DIGIT_PATTERN = /[\p{L}0-9]/u;
const ADDRESS_PATTERN = /^[\p{L}\p{M}0-9 .,'"&/()!#-]*$/u;

function error(kind: string, code: ApiProblemDetailsCode): ValidationError.WithoutFieldTree {
  return { kind, message: errorMessageFor(code) };
}

/** A name that must be there: required, up to 100, letters, digits, space and `. , ' " & / ( ) ! -`, with at least one letter or digit. */
export function nameErrors(value: string): ValidationError.WithoutFieldTree[] {
  const name = cleanName(value);
  if (name.length === 0) {
    return [error(CUSTOMER_ERROR.nameRequired, ApiProblemDetailsCode.Customer_name_required)];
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
    errors.push(error(CUSTOMER_ERROR.nameTooLong, ApiProblemDetailsCode.Customer_too_long));
  }
  if (!NAME_PATTERN.test(name) || !LETTER_OR_DIGIT_PATTERN.test(name)) {
    errors.push(error(CUSTOMER_ERROR.nameInvalid, ApiProblemDetailsCode.Customer_name_invalid));
  }
  return errors;
}

/** The Email: required (the text for an empty one is `customer.email_required`), up to 254, a valid format. */
export function customerEmailErrors(value: string): ValidationError.WithoutFieldTree[] {
  const email = value.trim();
  if (email.length === 0) {
    return [error(CUSTOMER_ERROR.emailRequired, ApiProblemDetailsCode.Customer_email_required)];
  }
  if (email.length > CUSTOMER_EMAIL_MAX_LENGTH) {
    return [error(CUSTOMER_ERROR.emailTooLong, ApiProblemDetailsCode.Customer_too_long)];
  }
  return isValidEmail(email)
    ? []
    : [error(CUSTOMER_ERROR.emailInvalid, ApiProblemDetailsCode.Customer_email_invalid)];
}

/** A phone row (and the On-site phone): an empty one is ignored, a typed one must be a valid 10-digit number. */
export function customerPhoneErrors(value: string): ValidationError.WithoutFieldTree[] {
  const phone = value.trim();
  return phone.length === 0 || normalizePhone(phone) !== null
    ? []
    : [error(CUSTOMER_ERROR.phoneInvalid, ApiProblemDetailsCode.Customer_phone_invalid)];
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
    return [error(CUSTOMER_ERROR.addressRequired, ApiProblemDetailsCode.Customer_address_required)];
  }
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (text.length > CUSTOMER_ADDRESS_MAX_LENGTH) {
    errors.push(error(CUSTOMER_ERROR.addressTooLong, ApiProblemDetailsCode.Customer_too_long));
  }
  if (!ADDRESS_PATTERN.test(text)) {
    errors.push(
      error(CUSTOMER_ERROR.addressInvalid, ApiProblemDetailsCode.Customer_address_invalid),
    );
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
    return [
      error(CUSTOMER_ERROR.otherLabelRequired, ApiProblemDetailsCode.Customer_other_label_required),
    ];
  }
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (label.length > CUSTOMER_OTHER_LABEL_MAX_LENGTH) {
    errors.push(error(CUSTOMER_ERROR.otherLabelTooLong, ApiProblemDetailsCode.Customer_too_long));
  }
  if (!ADDRESS_PATTERN.test(label)) {
    errors.push(
      error(CUSTOMER_ERROR.otherLabelInvalid, ApiProblemDetailsCode.Customer_address_invalid),
    );
  }
  return errors;
}

/**
 * The notes: up to 1,000 characters counted by `string.length` (the units .NET counts), after the ends are trimmed.
 * They stay typeable past the limit: the error shows, nothing is cut.
 */
export function notesErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value.trim().length > CUSTOMER_NOTES_MAX_LENGTH
    ? [error(CUSTOMER_ERROR.notesTooLong, ApiProblemDetailsCode.Customer_notes_too_long)]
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
