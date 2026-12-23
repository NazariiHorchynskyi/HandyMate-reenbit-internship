/** The card of a Customer who is gone (`404`), also when a request of its Edit sheet finds it out (2.1-T1, 2.3-T6). */
export const CUSTOMER_NOT_FOUND_MESSAGE = 'This customer no longer exists.';

/** The banner when Reload cannot read the Customer. */
export const CUSTOMER_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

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

// Delete (Design Note 2.3-T6), in the same sheet and with the same rule: none of these texts is logged. The text of a
// Customer who has a Job now is the one of its error code (`customer.cannot_be_deleted`).

/** The button above Archive customer; its confirm dialog has Keep and Delete (#700). */
export const DELETE_CUSTOMER_LABEL = 'Delete customer';

/** The title of the confirm dialog. */
export function deleteCustomerQuestion(name: string): string {
  return `Delete ${name}?`;
}

/** The sentence of the confirm dialog. */
export const DELETE_CUSTOMER_EXPLANATION = "This can't be undone.";

/** The danger banner when a delete fails for no connection or a server error, with Try again. */
export const DELETE_CUSTOMER_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** The amber banner of a refused delete once the Customer read again says they are archived. */
export const DELETE_ARCHIVED_CUSTOMER_MESSAGE =
  "This customer is archived now and can't be deleted.";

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
export const NO_ARCHIVED_TITLE = 'No archived customers yet.';
export const NO_ARCHIVED_TEXT =
  'When you archive a customer, they show up here. You can restore them anytime.';

/** The Archived customers screen when no archived Customer matches the search. */
export function noArchivedMatchMessage(search: string): string {
  return `No archived customer called '${search}'.`;
}

/** The note under the Archived customers list. */
export const ARCHIVED_NOTE =
  'Archived customers stay on their past jobs, estimates and invoices. Restore a customer to add new jobs for them.';
