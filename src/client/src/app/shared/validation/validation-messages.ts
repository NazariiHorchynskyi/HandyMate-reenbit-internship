import { ValidationError } from '@angular/forms/signals';

/** The words of each error, in order, as they are listed under the field. */
export function errorMessages(errors: readonly ValidationError[]): string[] {
  return errors.flatMap((error) => (error.message ? [error.message] : []));
}
