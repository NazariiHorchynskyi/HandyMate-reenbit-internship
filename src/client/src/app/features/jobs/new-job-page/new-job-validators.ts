import { REQUIRED, ValidationError, metadata, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import {
  ADDRESS_PATTERN,
  CUSTOMER_ADDRESS_MAX_LENGTH,
} from '../../../shared/validation/address-rules';
import { cleanAddress } from '../../../shared/validation/contact-rules';

/** The longest Job description (the server's `JobRules`, agreed with task 3.1-T1a), counted after trimming. */
export const JOB_DESCRIPTION_MAX_LENGTH = 100;

/** The longest Address of a Job: the Customer Address rule. */
export const JOB_ADDRESS_MAX_LENGTH = CUSTOMER_ADDRESS_MAX_LENGTH;

/** The texts of the New job form: the texts of the server's `job.*` codes, from `error-messages.ts`. */
export const NEW_JOB_MESSAGES = {
  customerRequired: errorMessageFor(ApiProblemDetailsCode.Job_customer_required),
  descriptionRequired: errorMessageFor(ApiProblemDetailsCode.Job_description_required),
  visitRequired: errorMessageFor(ApiProblemDetailsCode.Job_visits_required),
  descriptionTooLong: errorMessageFor(ApiProblemDetailsCode.Job_description_too_long),
  addressTooLong: errorMessageFor(ApiProblemDetailsCode.Job_address_too_long),
} as const;

/** The `kind` of each error of the text fields of this form. */
export const NEW_JOB_ERROR = {
  descriptionRequired: 'jobDescriptionRequired',
  descriptionTooLong: 'jobDescriptionTooLong',
  addressTooLong: 'jobAddressTooLong',
  addressInvalid: 'jobAddressInvalid',
  /** An error the server sent for the field after Save (it goes when the field is edited). */
  server: 'jobServer',
} as const;

/** What is typed in the two text fields; the Customer and the Visits are picked, so they are not here. */
export interface NewJobModel {
  address: string;
  description: string;
}

// CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029): what ends a line.
const LINE_BREAKS = /\s*[\r\n\u{85}\u{2028}\u{2029}]+\s*/gu;

/** The Job description is one line: every line break (typed or pasted) becomes one space, and the ends are trimmed. */
export function cleanDescription(value: string): string {
  return value.replace(LINE_BREAKS, ' ').trim();
}

/** The same line, but not trimmed, for what is typed (a trailing space is part of typing the next word). */
export function oneLine(value: string): string {
  return value.replace(LINE_BREAKS, ' ');
}

/** The Job description: required, up to 100 characters after cleaning; no limit while typing. */
export function descriptionErrors(value: string): ValidationError.WithoutFieldTree[] {
  const description = cleanDescription(value);
  if (description.length === 0) {
    return [
      { kind: NEW_JOB_ERROR.descriptionRequired, message: NEW_JOB_MESSAGES.descriptionRequired },
    ];
  }
  return description.length > JOB_DESCRIPTION_MAX_LENGTH
    ? [{ kind: NEW_JOB_ERROR.descriptionTooLong, message: NEW_JOB_MESSAGES.descriptionTooLong }]
    : [];
}

/**
 * The Address: optional, the Customer Address rules. As on the server, an Address that breaks both rules has both
 * errors, the length first.
 */
export function addressErrors(value: string): ValidationError.WithoutFieldTree[] {
  const address = cleanAddress(value);
  const errors: ValidationError.WithoutFieldTree[] = [];
  if (address.length > JOB_ADDRESS_MAX_LENGTH) {
    errors.push({ kind: NEW_JOB_ERROR.addressTooLong, message: NEW_JOB_MESSAGES.addressTooLong });
  }
  if (!ADDRESS_PATTERN.test(address)) {
    errors.push({
      kind: NEW_JOB_ERROR.addressInvalid,
      message: errorMessageFor(ApiProblemDetailsCode.Customer_address_invalid),
    });
  }
  return errors;
}

/** The client rules of the two text fields, as a Signal Forms schema. */
export const newJobSchema = schema<NewJobModel>((path) => {
  // Sets `required` on the textarea (the `*` is hidden from screen readers); the texts are the validators' below.
  metadata(path.description, REQUIRED, () => true);
  validate(path.description, ({ value }) => descriptionErrors(value()));
  validate(path.address, ({ value }) => addressErrors(value()));
});
