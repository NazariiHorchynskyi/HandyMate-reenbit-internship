import { REQUIRED, ValidationError, metadata, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { isValidEmail } from '../auth/shared/auth-validators';
import {
  businessNameErrors,
  normalizePhone,
  phoneErrors,
} from '../onboarding/onboarding-validators';

/** Mirrors `CompanyProfileRules.AddressMaxLength` on the server, counted after `cleanAddress`. */
export const ADDRESS_MAX_LENGTH = 100;

/** Mirrors `CompanyProfileRules.EmailMaxLength` on the server, counted after trimming. */
export const COMPANY_EMAIL_MAX_LENGTH = 254;

/** The company profile form's model: what the user types. An empty `phone2` means no second phone. */
export interface CompanyProfileModel {
  businessName: string;
  phone1: string;
  phone2: string;
  address: string;
  email: string;
}

/** The `kind` of the errors that only this form has; the name and phone errors keep the onboarding kinds. */
export const COMPANY_PROFILE_ERROR = {
  addressTooLong: 'addressTooLong',
  addressInvalid: 'addressInvalid',
  emailTooLong: 'emailTooLong',
  emailInvalid: 'emailInvalid',
  /** A text the server returned for the field; Signal Forms drops it on the next change of the field's value. */
  server: 'server',
} as const;

/**
 * Mirrors `CompanyProfileRules.CleanAddress`: curly quotes from phone keyboards become `'` and `"`, the ends are
 * trimmed and every run of whitespace becomes one space.
 */
export function cleanAddress(value: string): string {
  return value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
}

/** Mirrors `CompanyProfileRules.IsValidAddressText`: Latin letters, digits, the space and `. , ' " & / ( ) ! -`. */
export function isValidAddressText(address: string): boolean {
  return /^[A-Za-z0-9 .,'"&/()!-]*$/.test(address);
}

/**
 * The address's errors, or an empty list when it is valid or empty. As on the server, an address that breaks both
 * rules has both errors, the length first.
 */
export function addressErrors(value: string): ValidationError.WithoutFieldTree[] {
  const address = cleanAddress(value);
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (address.length > ADDRESS_MAX_LENGTH) {
    errors.push({
      kind: COMPANY_PROFILE_ERROR.addressTooLong,
      message: errorMessageFor(ApiProblemDetailsCode.Profile_too_long),
    });
  }
  if (!isValidAddressText(address)) {
    errors.push({
      kind: COMPANY_PROFILE_ERROR.addressInvalid,
      message: errorMessageFor(ApiProblemDetailsCode.Profile_address_invalid),
    });
  }
  return errors;
}

/** The company email's errors, or an empty list when it is valid or empty. Same format check as sign-up. */
export function companyEmailErrors(value: string): ValidationError.WithoutFieldTree[] {
  const email = value.trim();
  if (email.length === 0) {
    return [];
  }
  if (email.length > COMPANY_EMAIL_MAX_LENGTH) {
    return [
      {
        kind: COMPANY_PROFILE_ERROR.emailTooLong,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_too_long),
      },
    ];
  }
  return isValidEmail(email)
    ? []
    : [
        {
          kind: COMPANY_PROFILE_ERROR.emailInvalid,
          message: errorMessageFor(ApiProblemDetailsCode.Profile_email_invalid),
        },
      ];
}

/** The second phone's error: an empty row is ignored, a typed one must be a valid number. */
export function secondPhoneErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value.trim().length === 0 ? [] : phoneErrors(value);
}

/**
 * The phone numbers to send, as 10 digits each, in order. Empty entries are left out. It takes a list (the Customer
 * form's rows) or the Company profile model, whose first phone and second phone are the list `[phone1, phone2]`.
 */
export function phonesToSend(
  phones: readonly string[] | Pick<CompanyProfileModel, 'phone1' | 'phone2'>,
): string[] {
  const list = 'phone1' in phones ? [phones.phone1, phones.phone2] : phones;
  return list.flatMap((phone: string) => {
    const digits = phone.trim().length > 0 ? normalizePhone(phone.trim()) : null;
    return digits === null ? [] : [digits];
  });
}

/** The client rules of the company profile form (mirror of the server rules), as a Signal Forms schema. */
export const companyProfileSchema = schema<CompanyProfileModel>((path) => {
  // Sets `required` on the inputs (the `*` is hidden from screen readers); the texts are the validators' below.
  metadata(path.businessName, REQUIRED, () => true);
  metadata(path.phone1, REQUIRED, () => true);
  validate(path.businessName, ({ value }) => businessNameErrors(value()));
  validate(path.phone1, ({ value }) => phoneErrors(value()));
  validate(path.phone2, ({ value }) => secondPhoneErrors(value()));
  validate(path.address, ({ value }) => addressErrors(value()));
  validate(path.email, ({ value }) => companyEmailErrors(value()));
});
