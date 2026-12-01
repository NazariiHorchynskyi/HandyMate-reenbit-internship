import { REQUIRED, ValidationError, metadata, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import {
  ADDRESS_PATTERN,
  CUSTOMER_ADDRESS_MAX_LENGTH,
} from '../../../shared/validation/address-rules';
import { cleanAddress } from '../../../shared/validation/contact-rules';
import { cleanOneLine } from '../one-line-text';

/** The longest Job description (the server's `JobRules`, agreed with task 3.1-T1a), counted after trimming. */
export const JOB_DESCRIPTION_MAX_LENGTH = 100;

/** The longest Address of a Job: the Customer Address rule. */
export const JOB_ADDRESS_MAX_LENGTH = CUSTOMER_ADDRESS_MAX_LENGTH;

/** The texts of the Job form (New job and Edit job): the texts of the server's `job.*` codes, from `error-messages.ts`. */
export const JOB_FORM_MESSAGES = {
  customerRequired: errorMessageFor(ApiProblemDetailsCode.Job_customer_required),
  descriptionRequired: errorMessageFor(ApiProblemDetailsCode.Job_description_required),
  visitRequired: errorMessageFor(ApiProblemDetailsCode.Job_visits_required),
  descriptionTooLong: errorMessageFor(ApiProblemDetailsCode.Job_description_too_long),
  addressTooLong: errorMessageFor(ApiProblemDetailsCode.Job_address_too_long),
} as const;

/** The `kind` of each error of the text fields of this form. */
export const JOB_FORM_ERROR = {
  descriptionRequired: 'jobDescriptionRequired',
  descriptionTooLong: 'jobDescriptionTooLong',
  addressTooLong: 'jobAddressTooLong',
  addressInvalid: 'jobAddressInvalid',
  /** An error the server sent for the field after Save (it goes when the field is edited). */
  server: 'jobServer',
} as const;

/** What is typed in the two text fields; the Customer and the Visits are picked, so they are not here. */
export interface JobFormModel {
  address: string;
  description: string;
}

/** The Job description: required, up to 100 characters after cleaning; no limit while typing. */
export function descriptionErrors(value: string): ValidationError.WithoutFieldTree[] {
  const description = cleanOneLine(value);
  if (description.length === 0) {
    return [
      { kind: JOB_FORM_ERROR.descriptionRequired, message: JOB_FORM_MESSAGES.descriptionRequired },
    ];
  }
  return description.length > JOB_DESCRIPTION_MAX_LENGTH
    ? [{ kind: JOB_FORM_ERROR.descriptionTooLong, message: JOB_FORM_MESSAGES.descriptionTooLong }]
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
    errors.push({ kind: JOB_FORM_ERROR.addressTooLong, message: JOB_FORM_MESSAGES.addressTooLong });
  }
  if (!ADDRESS_PATTERN.test(address)) {
    errors.push({
      kind: JOB_FORM_ERROR.addressInvalid,
      message: errorMessageFor(ApiProblemDetailsCode.Customer_address_invalid),
    });
  }
  return errors;
}

/** The client rules of the two text fields, as a Signal Forms schema. */
export const jobFormSchema = schema<JobFormModel>((path) => {
  // Sets `required` on the textarea (the `*` is hidden from screen readers); the texts are the validators' below.
  metadata(path.description, REQUIRED, () => true);
  validate(path.description, ({ value }) => descriptionErrors(value()));
  validate(path.address, ({ value }) => addressErrors(value()));
});
