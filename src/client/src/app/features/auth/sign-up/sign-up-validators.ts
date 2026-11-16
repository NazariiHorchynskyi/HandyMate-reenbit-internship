import { schema, validate } from '@angular/forms/signals';
import { EMAIL_INVALID_ERROR, emailErrors } from '../shared/auth-validators';
import {
  SERVER_ERROR,
  confirmPasswordErrors,
  passwordErrors,
} from '../../../shared/validation/password-rules';

/** The sign-up form's model: what the user types. */
export interface SignUpModel {
  email: string;
  password: string;
  /** "Confirm password": checked against `password` on the client only, never sent. */
  confirmPassword: string;
}

/**
 * The `kind` of each error on the sign-up fields that is not a password rule (those are in `password-rules.ts`).
 * A `server` error carries the text the server returned for the field.
 */
export const SIGN_UP_ERROR = {
  emailInvalid: EMAIL_INVALID_ERROR,
  server: SERVER_ERROR,
} as const;

/** The client rules of the sign-up form (mirror of the server rules), as a Signal Forms schema. */
export const signUpSchema = schema<SignUpModel>((path) => {
  validate(path.email, ({ value }) => emailErrors(value()));
  validate(path.password, ({ value }) => passwordErrors(value()));
  validate(path.confirmPassword, ({ value, valueOf }) =>
    confirmPasswordErrors(value(), valueOf(path.password)),
  );
});
