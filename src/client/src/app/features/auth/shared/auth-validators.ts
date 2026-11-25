import { ValidationError } from '@angular/forms/signals';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import { isValidEmail } from '../../../shared/validation/contact-rules';

/** The `kind` of the error of an email that fails the rule below, on sign-up and sign-in. */
export const EMAIL_INVALID_ERROR = 'emailInvalid';

/** The email's error, or an empty list when it is valid. */
export function emailErrors(value: string): ValidationError.WithoutFieldTree[] {
  return isValidEmail(value)
    ? []
    : [
        {
          kind: EMAIL_INVALID_ERROR,
          message: errorMessageFor(ApiProblemDetailsCode.Auth_email_invalid),
        },
      ];
}
