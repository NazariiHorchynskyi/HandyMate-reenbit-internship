/** The banner when a Customer is gone (`404`), as the card says it (2.1-T1). */
export const CUSTOMER_NOT_FOUND_MESSAGE = 'This customer no longer exists.';

/** The banner when Reload cannot read the Customer. */
export const CUSTOMER_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** The amber banner under Phone (2.1-T1): the existing Customer's name is the one the server sent. */
export function duplicatePhoneMessage(name: string): string {
  return `${name} already has this phone number.`;
}
