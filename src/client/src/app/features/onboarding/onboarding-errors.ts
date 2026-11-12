import { errorMessageFor, errorToMessage } from '../../api/error-messages';
import { ApiFieldError, ApiProblemDetails } from '../../api/generated/api-client';

/** Where a failed save is shown: under the fields, or as a message for the whole form. */
export type OnboardingError =
  | { readonly kind: 'fields'; readonly businessName?: string; readonly phone?: string }
  | { readonly kind: 'form'; readonly message: string };

type OnboardingField = 'businessName' | 'phone';

/**
 * Maps anything `ProvidersClient.completeOnboarding` throws to what the screen shows.
 * - `validation.failed` with errors of known fields: each text goes under its field.
 * - any other problem (`resource.not_found`, `resource.changed_elsewhere`, `validation.failed` with no known field,
 *   `server.unexpected`): the text of its code as a form message.
 * - no problem body (status 0, an unexpected status): the form message from `errorToMessage`.
 */
export function toOnboardingError(error: unknown): OnboardingError {
  if (!isProblem(error)) {
    return { kind: 'form', message: errorToMessage(error) };
  }

  const fields: Partial<Record<OnboardingField, string>> = {};
  const fieldErrors: unknown[] = Array.isArray(error.errors) ? error.errors : [];
  for (const fieldError of fieldErrors.filter(isFieldError)) {
    const field = toOnboardingField(fieldError);
    if (field !== null && fields[field] === undefined) {
      fields[field] = errorMessageFor(fieldError.code);
    }
  }

  if (fields.businessName !== undefined || fields.phone !== undefined) {
    return { kind: 'fields', ...fields };
  }
  return { kind: 'form', message: errorMessageFor(error.code) };
}

function toOnboardingField(fieldError: ApiFieldError): OnboardingField | null {
  // The server sends the JSON names (`businessName`, `phone`); compare without case in case that ever changes.
  switch (fieldError.field.toLowerCase()) {
    case 'businessname':
      return 'businessName';
    case 'phone':
      return 'phone';
    default:
      return null;
  }
}

function isProblem(error: unknown): error is ApiProblemDetails {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string'
  );
}

function isFieldError(value: unknown): value is ApiFieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { field?: unknown }).field === 'string' &&
    typeof (value as { code?: unknown }).code === 'string'
  );
}
