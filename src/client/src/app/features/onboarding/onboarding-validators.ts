import { ValidationError, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { normalizePhone } from '../../shared/validation/contact-rules';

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
  phoneRequired: 'phoneRequired',
  phoneInvalid: 'phoneInvalid',
  server: 'server',
} as const;

/** The business name's error, or an empty list when it is valid. The texts are those of the server codes. */
export function businessNameErrors(value: string): ValidationError.WithoutFieldTree[] {
  const name = value.trim();
  if (name.length === 0) {
    return [
      {
        kind: ONBOARDING_ERROR.businessNameRequired,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_business_name_required),
      },
    ];
  }
  if (name.length > BUSINESS_NAME_MAX_LENGTH) {
    return [
      {
        kind: ONBOARDING_ERROR.businessNameTooLong,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_too_long),
      },
    ];
  }
  return [];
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
