import { ValidationError, schema, validate } from '@angular/forms/signals';
import { emailErrors } from '../shared/auth-validators';

/** The sign-in form's model: what the user types. */
export interface SignInModel {
  email: string;
  password: string;
}

/** The `kind` of the error of an empty password. */
export const PASSWORD_REQUIRED_ERROR = 'passwordRequired';

export const PASSWORD_REQUIRED_MESSAGE = 'Password is required.';

/**
 * The password's error, or an empty list. Only "not empty": sign-in checks a password, it does not choose one,
 * so the D2 rules are not applied (an account made under an older rule must still sign in). The server decides.
 */
export function passwordRequiredErrors(value: string): ValidationError.WithoutFieldTree[] {
  return value.length === 0
    ? [{ kind: PASSWORD_REQUIRED_ERROR, message: PASSWORD_REQUIRED_MESSAGE }]
    : [];
}

/** The client rules of the sign-in form, as a Signal Forms schema. */
export const signInSchema = schema<SignInModel>((path) => {
  validate(path.email, ({ value }) => emailErrors(value()));
  validate(path.password, ({ value }) => passwordRequiredErrors(value()));
});
