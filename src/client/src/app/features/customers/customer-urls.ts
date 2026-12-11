import { HeaderBack } from '../../layout/provider-shell/screen-header/screen-header.service';
import { ReturnTarget } from '../../shared/history/return-target';

/** The Customers tab: the list of active Customers. */
export const CUSTOMERS_URL = '/customers';

/** The list of archived Customers. */
export const ARCHIVED_CUSTOMERS_URL = '/customers/archived';

/** What a card opened from Archived customers returns to: "‹ Archived" (BUG-019, developer decision). */
export const FROM_ARCHIVED: ReturnTarget = { label: 'Archived', url: ARCHIVED_CUSTOMERS_URL };

/**
 * The back of a card opened from Archived customers once its Customer is active again (restored here or elsewhere):
 * the archived list no longer shows it, so "‹ Customers", always to the list of active Customers (as "‹ Jobs").
 */
export const BACK_TO_CUSTOMERS: HeaderBack = {
  label: 'Customers',
  url: CUSTOMERS_URL,
  alwaysUrl: true,
};
