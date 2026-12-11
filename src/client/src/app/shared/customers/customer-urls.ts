import { ReturnTarget } from '../history/return-target';

/** The Customers tab: the list of active Customers. */
export const CUSTOMERS_URL = '/customers';

/** The list of archived Customers. */
export const ARCHIVED_CUSTOMERS_URL = '/customers/archived';

/** What a card opened from Archived customers returns to: "‹ Archived" (BUG-019, developer decision). */
export const FROM_ARCHIVED: ReturnTarget = { label: 'Archived', url: ARCHIVED_CUSTOMERS_URL };

/** The card of a Customer (`/customers/{id}`), the id kept as one path segment whatever it holds. */
export function customerUrlOf(id: string): string {
  return `${CUSTOMERS_URL}/${encodeURIComponent(id)}`;
}
