import { ApiProblemDetailsCode, SwaggerException } from './generated/api-client';
import {
  ESTIMATE_ITEM_QUANTITY_MAX,
  ESTIMATE_ITEM_QUANTITY_MIN,
  ESTIMATE_ITEMS_MAX,
} from './generated/api-limits';

// The Customer Address rule, which the Job address keeps: lists every allowed character besides letters and numbers.
const ADDRESS_INVALID_MESSAGE =
  'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! - # : ;';

/**
 * The one text for a field over its length limit, everywhere in the app (UX-DR47): every "too long" code of the server,
 * and the client's own checks of the password and of the Customer's rejection comment.
 */
export const TOO_LONG_MESSAGE = 'This is too long. Please shorten it.';

/**
 * Texts shown to the user for the stable error codes the API returns in `ApiProblemDetails.code`.
 * `ApiProblemDetailsCode` is generated from the server's `ErrorCodes`, so a new server code
 * does not compile here until it gets a text.
 */
export const ERROR_MESSAGES: Readonly<Record<ApiProblemDetailsCode, string>> = {
  [ApiProblemDetailsCode.Server_unexpected]:
    'Something went wrong on our side. Please try again later.',
  // The email has an account, so the password is the wrong one (1.4-T5); also an empty or too long input.
  [ApiProblemDetailsCode.Auth_invalid_credentials]: 'Email or password is incorrect.',
  // Sign-in and forgot-password (client decision 2026-11-12, 1.4-T5). Forgot password adds a "Create an account" link.
  [ApiProblemDetailsCode.Auth_account_not_found]: "We couldn't find an account with that email.",
  // Normally not shown: the client refreshes the token or opens P-01. 1.3-T4 adds "Your drafts are saved."
  [ApiProblemDetailsCode.Auth_unauthorized]: 'Please sign in again.',
  // Normally not shown either: a failed refresh opens P-01.
  [ApiProblemDetailsCode.Auth_refresh_token_invalid]: 'Please sign in again.',
  [ApiProblemDetailsCode.Validation_failed]:
    'Some fields are not filled in correctly. Check them and try again.',
  // The same text for a missing record and another Provider's record: the API never tells them apart.
  [ApiProblemDetailsCode.Resource_not_found]: "We can't find that. It may have been deleted.",
  [ApiProblemDetailsCode.Rate_limit_exceeded]:
    'Too many attempts. Please wait a few minutes and try again.',
  [ApiProblemDetailsCode.Auth_email_invalid]: 'Enter an email like name@example.com.',
  [ApiProblemDetailsCode.Auth_password_too_weak]:
    'Use at least 8 characters, with a capital letter and a digit.',
  // D6: never says that the email is already registered.
  [ApiProblemDetailsCode.Auth_sign_up_failed]:
    "We couldn't create an account. If this is your email, sign in or reset your password.",
  // The code covers a wrong, changed or expired link and an unknown account, so the text names no single reason.
  [ApiProblemDetailsCode.Auth_confirmation_link_invalid]:
    'This link is invalid or has expired. Continue to the app and use Resend confirmation to get a new one.',
  // An edit sent an old version: the profile was saved on another device in the meantime.
  [ApiProblemDetailsCode.Resource_changed_elsewhere]:
    'This was changed on another device. Reload to see the latest.',
  // Company profile (Story 1.5). One code per kind of rule; the field says where it belongs.
  [ApiProblemDetailsCode.Profile_business_name_required]: 'Add your business name.',
  // The Company profile's address signs without `# : ;`, and at least one letter or digit (BUG-038).
  [ApiProblemDetailsCode.Profile_business_name_invalid]:
    'Use only English letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
  [ApiProblemDetailsCode.Profile_phone_required]: 'Add your phone number.',
  // A server guard with the same text: the form stops an empty first phone itself (BUG-039).
  [ApiProblemDetailsCode.Profile_phones_required]: 'Add your phone number.',
  // The same text as customer.phone_invalid: one phone rule, one text (Nazarii, 16.11).
  [ApiProblemDetailsCode.Profile_phone_invalid]: 'Enter a valid US phone number.',
  [ApiProblemDetailsCode.Profile_too_many_phones]: 'You can add up to 2 phone numbers.',
  // The same code for the business name, the address, the email and the tax name; the form also limits the length.
  [ApiProblemDetailsCode.Profile_too_long]: TOO_LONG_MESSAGE,
  // Written for 1.5-T1 without a UX text yet: to be checked by UX. Lists every allowed character.
  [ApiProblemDetailsCode.Profile_address_invalid]:
    'Use only English letters, numbers, spaces and these signs: . , \' " & / ( ) ! - # : ;',
  // Company email (Story 1.7, 1.7-T4); the field is "email". Too long reuses profile.too_long.
  // Text from the Company profile design (option B, field errors): the same as the sign-up email text.
  [ApiProblemDetailsCode.Profile_email_invalid]: 'Enter an email like name@example.com.',
  // Company logo (Story 1.7); the field is "logo". The too-large text is the agreed one (BUG-041); the type text is still to be checked by UX.
  // The type is checked on the file itself, so a renamed WebP or HEIC photo gets the first text too.
  [ApiProblemDetailsCode.Profile_logo_type_invalid]: 'Use a JPG or PNG image.',
  [ApiProblemDetailsCode.Profile_logo_too_large]:
    'This picture is too big. Please choose a smaller one.',
  // Tax settings and time zone (Story 1.8, P-23). The tax name and rate texts below are the agreed ones; the rate range
  // and the time zone texts were written with the server task and are still to be checked by UX.
  // P-23 (1.8-T3) is to ignore keystrokes that break the rate rules, so the rate texts are a server guard.
  [ApiProblemDetailsCode.Profile_tax_rate_required]: 'Add a tax rate.',
  [ApiProblemDetailsCode.Profile_tax_rate_invalid]:
    'Enter a rate from 0 to 100, with up to 3 digits after the decimal point.',
  [ApiProblemDetailsCode.Profile_tax_name_required]: 'Add a tax name.',
  // Lists every allowed character; digits are not allowed.
  [ApiProblemDetailsCode.Profile_tax_name_invalid]: "Use only letters, spaces and - . , ' & / ( ).",
  [ApiProblemDetailsCode.Profile_time_zone_invalid]: 'Pick a US time zone from the list.',
  // Story 1.4: one code for a wrong, changed, expired or already used reset link.
  [ApiProblemDetailsCode.Auth_reset_link_invalid]: 'This link has expired. Request a new one.',
  // Change password on P-26 (Story 1.9). The texts are the ones in EXPERIENCE.md P-26. The current password code also
  // covers an empty one.
  [ApiProblemDetailsCode.Auth_current_password_wrong]: 'Wrong current password.',
  [ApiProblemDetailsCode.Auth_password_unchanged]:
    'The new password must be different from the current one.',
  // Customer card (Story 2.1, P-10). The name, email, phone, Other label and notes texts are fixed by the form design
  // (2.1-T1); the others were written with the server task (2.1-T2) and are still to be checked by UX. Most of those are
  // server guards: the form caps the rows at 3, leaves empty rows out and always selects a label.
  [ApiProblemDetailsCode.Customer_name_required]: 'Add a customer name.',
  // The Business name characters (BA decision, 16.11); also on the On-site contact's name.
  [ApiProblemDetailsCode.Customer_name_invalid]:
    'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
  // The text for an empty email is not agreed yet; until then it is the wrong-email text (Story 2.1).
  [ApiProblemDetailsCode.Customer_email_required]: 'Enter an email like name@example.com.',
  [ApiProblemDetailsCode.Customer_email_invalid]: 'Enter an email like name@example.com.',
  // Also on the On-site contact's phone. The same text as profile.phone_invalid (2.1-T2 Design Note, question 1).
  [ApiProblemDetailsCode.Customer_phone_invalid]: 'Enter a valid US phone number.',
  [ApiProblemDetailsCode.Customer_too_many_phones]: 'You can add up to 3 phone numbers.',
  [ApiProblemDetailsCode.Customer_too_many_addresses]: 'You can add up to 3 addresses.',
  [ApiProblemDetailsCode.Customer_address_required]: 'Add the address or remove this line.',
  // Lists every allowed character besides letters and numbers; also on the Other label.
  [ApiProblemDetailsCode.Customer_address_invalid]: ADDRESS_INVALID_MESSAGE,
  [ApiProblemDetailsCode.Customer_address_label_required]:
    'Pick a label: Home, Rental, Work or Other.',
  [ApiProblemDetailsCode.Customer_other_label_required]: 'Add a label.',
  [ApiProblemDetailsCode.Customer_notes_too_long]: TOO_LONG_MESSAGE,
  // The same code for the name, email, Address, Other label and On-site contact name; the form limits the length.
  [ApiProblemDetailsCode.Customer_too_long]: TOO_LONG_MESSAGE,
  // A warning (409), not an error: the Customer form shows "{name} already has this phone number." with the name the
  // server sent (Story 2.1-T3), so this plain text is only the fallback.
  [ApiProblemDetailsCode.Customer_duplicate_phone]:
    'Another customer already has this phone number.',
  // A delete met a Job added meanwhile (Story 2.3, Design Note 2.3-T6): the amber banner of the Edit customer sheet.
  [ApiProblemDetailsCode.Customer_cannot_be_deleted]:
    "This customer has a job now and can't be deleted. You can archive instead.",
  // My Items (Story 2.4, Design Note 2.4-T1b). name_invalid is seen only with pasted text: the form stops Enter.
  [ApiProblemDetailsCode.Catalog_item_name_required]: 'Add an item name.',
  [ApiProblemDetailsCode.Catalog_item_name_too_long]: TOO_LONG_MESSAGE,
  [ApiProblemDetailsCode.Catalog_item_name_invalid]: 'Keep the item name on one line.',
  [ApiProblemDetailsCode.Catalog_item_price_required]: 'Enter a price.',
  [ApiProblemDetailsCode.Catalog_item_price_out_of_range]:
    'Enter a price from $0.00 to $999,999.99.',
  [ApiProblemDetailsCode.Catalog_item_type_required]: 'Choose Service or Material.',
  [ApiProblemDetailsCode.Catalog_item_tax_status_required]: 'Choose Taxable or Not taxable.',
  // New Job (Story 3.1, Design Note 3.1-T1b, section 4): the texts agreed on 24 and 25 Nov (#212, OQ-72).
  // customer_not_found comes only when every other field is valid; the *_invalid codes are seen only with pasted text.
  [ApiProblemDetailsCode.Job_customer_required]: 'Choose a customer.',
  [ApiProblemDetailsCode.Job_customer_not_found]:
    'This customer is no longer available. Choose another one.',
  [ApiProblemDetailsCode.Job_description_required]: 'Add a job description.',
  [ApiProblemDetailsCode.Job_description_too_long]: TOO_LONG_MESSAGE,
  [ApiProblemDetailsCode.Job_description_invalid]: 'Keep it on one line.',
  [ApiProblemDetailsCode.Job_address_too_long]: TOO_LONG_MESSAGE,
  // The same text as customer.address_invalid: the Job address keeps the Customer Address rules.
  [ApiProblemDetailsCode.Job_address_invalid]: ADDRESS_INVALID_MESSAGE,
  [ApiProblemDetailsCode.Job_visits_required]: 'Add at least one visit.',
  [ApiProblemDetailsCode.Job_too_many_visits]: 'Add up to 5 visits.',
  [ApiProblemDetailsCode.Visit_date_required]: 'Choose a date.',
  // A Visit that would already be over in the Provider's saved time zone, on a new Job and on an added or changed Visit
  // alike (Design Note 3.3-T1b, decision E1); the date picker also greys out past days.
  [ApiProblemDetailsCode.Visit_date_in_past]: 'Choose today or a later date.',
  [ApiProblemDetailsCode.Visit_start_time_required]: 'Choose a start time.',
  [ApiProblemDetailsCode.Visit_end_time_required]: 'Choose an end time.',
  // Only an end equal to the start: an earlier end means the next day (decision F). The BA text of 25 Nov (Story 3.3).
  [ApiProblemDetailsCode.Visit_end_not_after_start]: 'End time must be after the start.',
  [ApiProblemDetailsCode.Visit_purpose_required]: 'Add a purpose.',
  [ApiProblemDetailsCode.Visit_purpose_too_long]: TOO_LONG_MESSAGE,
  [ApiProblemDetailsCode.Visit_purpose_invalid]: 'Keep it on one line.',
  // A Visit whose day and end have both passed is view only (Story 3.3, Design Note 3.3-T1b, decision D1).
  [ApiProblemDetailsCode.Visit_past_locked]: "This visit is over and can't be changed.",
  // Job statuses (Story 3.5, Design Note 3.5-T1b, decision 8): the texts the card #237 proposes, to confirm with the BA.
  // No screen uses them yet; the card plans that the Job screen (3.5-T2c) reloads the Job on these, so they become a fallback.
  [ApiProblemDetailsCode.Job_completed_locked]: "This job is completed and can't be changed.",
  [ApiProblemDetailsCode.Job_already_canceled]: 'This job is already canceled.',
  [ApiProblemDetailsCode.Job_not_canceled]: "This job isn't canceled.",
  [ApiProblemDetailsCode.Job_locked]: "This job can't be changed now.",
  // Estimates (Story 4.1, Design Note 4.1-T1; the item limits and Line item texts from Design Note 4.2-T1).
  [ApiProblemDetailsCode.Estimate_items_required]: 'Add at least one item.',
  // The text of Story 4.2 (#245); the form never sends more than the limit, so it is a server guard. The limits come
  // from the server's openapi.json (generated/api-limits.ts); they are small enough to need no thousands separator.
  [ApiProblemDetailsCode.Estimate_too_many_items]: `An estimate can have up to ${ESTIMATE_ITEMS_MAX} items.`,
  // A Taxable item and no tax rate (not set up, or 0%), on items (Design Note 4.3-T1); the form (4.3-T2) offers Settings.
  [ApiProblemDetailsCode.Estimate_tax_rate_required]: 'Set up your tax rate in Settings.',
  // An edit or a delete of an Estimate that is not a Draft, on id (Story 4.4, Design Note 4.4-T1); the client reads it again.
  [ApiProblemDetailsCode.Estimate_not_draft]: "This estimate can't be changed any more.",
  // A revise of an Estimate that is not Not approved, on id (Story 4.11, Design Note 4.11-T1); the client reads it again.
  [ApiProblemDetailsCode.Estimate_not_revisable]: "This estimate can't be revised any more.",
  [ApiProblemDetailsCode.Invoice_not_revisable]: "This invoice can't be revised any more.",
  // Generate link, Edit or Delete of an Invoice that is not Pending (Rejected, Paid or Canceled), on id (Design Notes 5.3-T1
  // and 5.7/5.8-T1): one text for the code; the screen reads the Invoice again.
  [ApiProblemDetailsCode.Invoice_not_pending]: "This invoice can't be changed any more.",
  // An edit, a delete or a revise of an Estimate whose Job has an Invoice, on id (Design Note 5.1-T1); the client reads it again.
  [ApiProblemDetailsCode.Estimate_invoiced]:
    "This job has an invoice, so the estimate can't be changed.",
  // A second tap or a second device on the same Job; the form (4.1-T2) opens the Estimate that exists.
  [ApiProblemDetailsCode.Estimate_already_exists]: 'This job already has an estimate.',
  // The cards of the Customer's page from the link (Design Note 4.7-T2, decision 10): a 404 for an unknown, deleted or
  // expired link alike, and a 410 for a canceled Estimate.
  [ApiProblemDetailsCode.Estimate_link_expired]: 'This link has expired.',
  [ApiProblemDetailsCode.Estimate_canceled]: 'This estimate was canceled.',
  // The same two answers for the Invoice's link (Story 5.9, Design Note 5.9-T1): 404 for an unknown, deleted or expired link, 410 for a canceled Invoice.
  [ApiProblemDetailsCode.Invoice_link_expired]: 'This link has expired.',
  [ApiProblemDetailsCode.Invoice_canceled]: 'This invoice was canceled.',
  [ApiProblemDetailsCode.Invoice_already_answered]: 'This invoice was already answered.',
  // The Customer's answer from the link (Stories 4.8 and 4.9, Design Note 4.8-T1). The page (4.8-T2) shows the saved
  // answer instead of this text; it is a fallback. The two comment codes come back as field errors on `comment`.
  [ApiProblemDetailsCode.Estimate_already_answered]: 'You have already answered this estimate.',
  [ApiProblemDetailsCode.Estimate_comment_required]: 'Please tell us what to change.',
  [ApiProblemDetailsCode.Estimate_comment_too_long]: TOO_LONG_MESSAGE,
  // The same for an Invoice's rejection (Story 5.10, Design Note 5.10/5.11-T1): field errors on `comment`.
  [ApiProblemDetailsCode.Invoice_comment_required]: 'Please tell us what to change.',
  [ApiProblemDetailsCode.Invoice_comment_too_long]: TOO_LONG_MESSAGE,
  // A Job with an Invoice takes no Estimate (Design Note 4.5-T1, from Epic 5): shown as a toast when the new Estimate
  // form goes back to the Job.
  [ApiProblemDetailsCode.Job_invoiced]: 'This job already has an invoice.',
  // A new Invoice made directly in a Job (Story 5.2, Design Note 5.2-T1), on jobId: the Job has an Estimate, or already an
  // Invoice (a second tap or a second device). The form (5.2-T2) shows them as a toast and goes back to the Job.
  [ApiProblemDetailsCode.Invoice_estimate_exists]: 'This job already has an estimate.',
  [ApiProblemDetailsCode.Invoice_already_exists]: 'This job already has an invoice.',
  // Add again of a Job's Invoice when it has no Estimate or the Estimate is not Approved, on jobId (Design Note 5.7/5.8-T1);
  // the client reads the Job again (5.7/5.8-T2). The BA may change the text.
  [ApiProblemDetailsCode.Invoice_estimate_not_approved]: "This job's estimate isn't approved yet.",
  // Edit and delete a Job (Story 3.6, Design Note 3.6-T1, decision 8): a Job with an Estimate the Customer has answered
  // is refused too (Story 4.1); the client reloads on it (3.6-T2).
  [ApiProblemDetailsCode.Job_cannot_be_deleted]: "This job can't be deleted anymore.",
  // Add expense (Story 6.1, Design Note 6.1-T1, decision D): name and amount on their fields, the limit of 20 on expenses.
  // The too_many text is confirmed by the BA, 14 Dec 2026; the screen hides Add expense at 20 (Story 6.3).
  [ApiProblemDetailsCode.Expense_name_required]: 'Add an expense name.',
  [ApiProblemDetailsCode.Expense_name_too_long]: TOO_LONG_MESSAGE,
  [ApiProblemDetailsCode.Expense_name_one_line]: 'Keep the expense name on one line.',
  [ApiProblemDetailsCode.Expense_amount_out_of_range]: 'Enter an amount more than $0.',
  [ApiProblemDetailsCode.Expense_too_many]: 'A job can have up to 20 expenses.',
  // A Line item, each on items[i].field. Name, price, type and tax reuse the My Items texts, so one rule reads the same.
  [ApiProblemDetailsCode.Estimate_item_name_required]: 'Add an item name.',
  [ApiProblemDetailsCode.Estimate_item_name_too_long]: TOO_LONG_MESSAGE,
  [ApiProblemDetailsCode.Estimate_item_name_invalid]: 'Keep the item name on one line.',
  [ApiProblemDetailsCode.Estimate_item_price_required]: 'Enter a price.',
  [ApiProblemDetailsCode.Estimate_item_price_out_of_range]:
    'Enter a price from $0.00 to $999,999.99.',
  [ApiProblemDetailsCode.Estimate_item_type_required]: 'Choose Service or Material.',
  [ApiProblemDetailsCode.Estimate_item_taxable_required]: 'Choose Taxable or Not taxable.',
  // New texts, to confirm with the BA (Design Note 4.2-T1, section 7); the stepper always holds a number.
  [ApiProblemDetailsCode.Estimate_item_quantity_required]: 'Enter a quantity.',
  [ApiProblemDetailsCode.Estimate_item_quantity_out_of_range]: `Enter a quantity from ${ESTIMATE_ITEM_QUANTITY_MIN} to ${ESTIMATE_ITEM_QUANTITY_MAX}.`,
};

export const FALLBACK_ERROR_MESSAGE = 'Something went wrong. Please try again.';

export const NETWORK_ERROR_MESSAGE =
  'Cannot reach the server. Check your connection and try again.';

/**
 * The danger banner of the Company profile when a save cannot reach the server (1.7-T2). It has no API code: the
 * screen keeps everything typed and staged, and Try again resumes at the step that failed.
 */
export const SAVE_NETWORK_ERROR_MESSAGE =
  "Couldn't save. Check your signal and try again. Nothing you typed is lost.";

/**
 * The danger banner of the Job screen when Cancel job, Move to Active or Add invoice again fails with no signal (or a
 * `500`), with Try again (Story 3.5, layout `job_status_save_error`). The Estimate and Invoice screens show it too, when
 * an action of theirs cannot be sent. Nothing is typed there, so it drops "Nothing you typed is lost.".
 */
export const JOB_STATUS_SAVE_ERROR_MESSAGE = "Couldn't save. Check your signal and try again.";

/**
 * The Customer's page when an answer (Approve or Reject) cannot be sent: no signal, a timeout or a `5xx`. The dialog or
 * the sheet stays with **Try again**, and the comment stays (Design Note 4.8-T2).
 */
export const ANSWER_SEND_ERROR_MESSAGE = "Couldn't send. Check your signal and try again.";

/**
 * The Payment page when Pay cannot be sent: no signal, a timeout with no payment on the read after it, `429` or `5xx`.
 * The bold title of its danger banner; the line under it is the load error's "Check your signal and try again."
 * (Design Note 5.9-T2, decision 9: "Couldn't send…" reads wrong for a payment).
 */
export const PAY_ERROR_TITLE = "Couldn't pay.";

export function errorMessageFor(code: string | undefined): string {
  const messages: Readonly<Record<string, string | undefined>> = ERROR_MESSAGES;
  return (code !== undefined ? messages[code] : undefined) ?? FALLBACK_ERROR_MESSAGE;
}

/**
 * Text for anything thrown by a generated API client call. The client throws the problem body itself
 * for responses that have one, and a `SwaggerException` for everything else, including status 0
 * when the server cannot be reached.
 */
export function errorToMessage(error: unknown): string {
  if (isProblem(error)) {
    return errorMessageFor(error.code);
  }
  if (error instanceof SwaggerException && error.status === 0) {
    return NETWORK_ERROR_MESSAGE;
  }
  return FALLBACK_ERROR_MESSAGE;
}

/**
 * True when a generated API client call failed with `auth.account_not_found`: Forgot password then adds a
 * "Create an account" link to the message (1.4-T5).
 */
export function isAccountNotFound(error: unknown): boolean {
  return isProblem(error) && error.code === ApiProblemDetailsCode.Auth_account_not_found;
}

function isProblem(error: unknown): error is { code: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  );
}
