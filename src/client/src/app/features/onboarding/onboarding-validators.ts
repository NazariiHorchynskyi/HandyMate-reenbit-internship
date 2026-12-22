import { ValidationError, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { cleanAddress, normalizePhone } from '../../shared/validation/contact-rules';

/** Mirrors `CompanyProfileRules.BusinessNameMaxLength` on the server. */
export const BUSINESS_NAME_MAX_LENGTH = 30;

/** The onboarding form's model: what the user types. */
export interface OnboardingModel {
  businessName: string;
  phone: string;
}

/**
 * The `kind` of each error on the onboarding fields. A `server` error carries the text the server returned for the
 * field; Signal Forms drops it on the next change of the field's value.
 */
export const ONBOARDING_ERROR = {
  businessNameRequired: 'businessNameRequired',
  businessNameTooLong: 'businessNameTooLong',
  businessNameInvalid: 'businessNameInvalid',
  phoneRequired: 'phoneRequired',
  phoneInvalid: 'phoneInvalid',
  server: 'server',
} as const;

/**
 * Mirrors `CompanyProfileRules.CleanBusinessName`: curly quotes from phone keyboards become straight, the ends are trimmed,
 * every run of whitespace becomes one space, and an accent typed apart joins its letter (NFC).
 */
export function cleanBusinessName(value: string): string {
  return cleanAddress(value).normalize('NFC');
}

// Mirror `CompanyProfileRules.IsValidBusinessNameText`: Latin letters (accents included: À–ɏ without × and ÷), the digits
// 0-9, the space and `. , ' " & / ( ) ! -`, with at least one letter or digit. Cyrillic and emoji are refused (BUG-038).
const BUSINESS_NAME_PATTERN = /^[A-Za-z0-9\u{C0}-\u{D6}\u{D8}-\u{F6}\u{F8}-\u{24F} .,'"&/()!-]*$/u;
const LATIN_LETTER_OR_DIGIT_PATTERN = /[A-Za-z0-9\u{C0}-\u{D6}\u{D8}-\u{F6}\u{F8}-\u{24F}]/u;

/**
 * The business name's errors, or an empty list when it is valid. The texts are those of the server codes. As on the
 * server, a name that breaks both rules has both errors, the length first.
 */
export function businessNameErrors(value: string): ValidationError.WithoutFieldTree[] {
  const name = cleanBusinessName(value);
  if (name.length === 0) {
    return [
      {
        kind: ONBOARDING_ERROR.businessNameRequired,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_business_name_required),
      },
    ];
  }
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (name.length > BUSINESS_NAME_MAX_LENGTH) {
    errors.push({
      kind: ONBOARDING_ERROR.businessNameTooLong,
      message: errorMessageFor(ApiProblemDetailsCode.Profile_too_long),
    });
  }
  if (!BUSINESS_NAME_PATTERN.test(name) || !LATIN_LETTER_OR_DIGIT_PATTERN.test(name)) {
    errors.push({
      kind: ONBOARDING_ERROR.businessNameInvalid,
      message: errorMessageFor(ApiProblemDetailsCode.Profile_business_name_invalid),
    });
  }
  return errors;
}

/** The phone's error, or an empty list when it is valid. The texts are those of the server codes. */
export function phoneErrors(value: string): ValidationError.WithoutFieldTree[] {
  const phone = value.trim();
  if (phone.length === 0) {
    return [
      {
        kind: ONBOARDING_ERROR.phoneRequired,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_phone_required),
      },
    ];
  }
  if (normalizePhone(phone) === null) {
    return [
      {
        kind: ONBOARDING_ERROR.phoneInvalid,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_phone_invalid),
      },
    ];
  }
  return [];
}

/** The client rules of the onboarding form (mirror of the server rules), as a Signal Forms schema. */
export const onboardingSchema = schema<OnboardingModel>((path) => {
  validate(path.businessName, ({ value }) => businessNameErrors(value()));
  validate(path.phone, ({ value }) => phoneErrors(value()));
});
