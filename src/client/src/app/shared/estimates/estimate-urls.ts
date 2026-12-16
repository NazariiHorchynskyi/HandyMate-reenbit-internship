/** Estimates & Invoices below More (Story 4.13): the Estimates list. */
export const ESTIMATES_LIST_URL = '/more/estimates-and-invoices';

/**
 * The new Estimate form opened from the Estimates list, with Choose job (Design Note 4.14-T1, decision B1). Add estimate
 * opens it, and the shell's routes give it its full-screen route.
 */
export const NEW_ESTIMATE_FROM_LIST_URL = `${ESTIMATES_LIST_URL}/new-estimate`;

/** Estimates & Invoices on its Invoices tab (Story 5.6): where the new Invoice form returns to by default. */
export const INVOICES_LIST_URL = `${ESTIMATES_LIST_URL}?tab=invoices`;

/**
 * The new Invoice form opened from the Invoices list, with Choose job (Design Note 5.6-T1, decision D1). Add invoice
 * opens it, and the shell's routes give it its full-screen route.
 */
export const NEW_INVOICE_FROM_LIST_URL = `${ESTIMATES_LIST_URL}/new-invoice`;
