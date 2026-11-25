/** The banner when a Customer is gone (`404`), as the card says it (2.1-T1). */
export const CUSTOMER_NOT_FOUND_MESSAGE = 'This customer no longer exists.';

/** The banner when Reload cannot read the Customer. */
export const CUSTOMER_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** The toast after Save in New customer from Choose customer (3.2-T2a): not "Saved.", which would read as the Job. */
export const CUSTOMER_SAVED_MESSAGE = 'Customer saved.';

/** The amber banner under Phone (2.1-T1): the existing Customer's name is the one the server sent. */
export function duplicatePhoneMessage(name: string): string {
  return `${name} already has this phone number.`;
}

// Archive and Restore (Design Notes 2.3-T1 and 2.3-T3). The names are the Provider's own Customers, shown on their
// own screen only; none of these texts is logged.

/** The button at the end of the Edit customer sheet, and the action of its confirm dialog. */
export const ARCHIVE_CUSTOMER_LABEL = 'Archive customer';

/** The title of the confirm dialog. */
export function archiveQuestion(name: string): string {
  return `Archive ${name}?`;
}

/** The sentence of the confirm dialog. */
export const ARCHIVE_EXPLANATION =
  "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers.";

/** Added to the confirm dialog's sentence when the Edit sheet has changes that are not saved. */
export const ARCHIVE_UNSAVED_WARNING = "Changes you haven't saved will be lost.";

/** The toast after an archive, on the Customers list. */
export function archivedMessage(name: string): string {
  return `${name} archived.`;
}

/** The toast after a restore, on the Archived customers screen or the card. */
export function restoredMessage(name: string): string {
  return `${name} restored.`;
}

/** The danger banner when a restore fails for no connection or a server error, with Try again. */
export const RESTORE_ERROR_MESSAGE = "Couldn't save. Check your signal and try again.";

/** The neutral banner of an archived card, with Restore. */
export const ARCHIVED_CARD_MESSAGE = 'This customer is archived.';

/** The empty Customers list when every Customer is archived. */
export const ALL_ARCHIVED_MESSAGE = 'All your customers are archived.';

/** The empty Archived customers screen: the title and the sentence under it. */
export const NO_ARCHIVED_TITLE = 'No archived customers.';
export const NO_ARCHIVED_TEXT =
  'When you archive a customer, they show up here. You can restore them anytime.';

/** The Archived customers screen when no archived Customer matches the search. */
export function noArchivedMatchMessage(search: string): string {
  return `No archived customer called '${search}'.`;
}

/** The note under the Archived customers list. */
export const ARCHIVED_NOTE =
  'Archived customers stay on their past jobs and invoices. Restore one to use it on new estimates again.';
