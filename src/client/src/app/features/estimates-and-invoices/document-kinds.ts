import { CounterNoun } from '../../shared/customers/customer-search';
import { estimateStatusLook } from '../../shared/estimates/estimate-statuses';
import { invoiceStatusLook } from '../../shared/invoices/invoice-statuses';
import { StatusFamily } from '../../shared/ui/status-chip/status-chip';
import { DocumentTab } from './document-tabs/document-tabs';

/**
 * The fields both list rows share (`GET /api/estimates` and `GET /api/invoices`), so one tab and one card show either
 * (Design Note 5.5-T2, decisions 1 and 3).
 */
export interface DocumentRow {
  readonly id: string;
  /** `E-0047` or `I-0003`. */
  readonly number: string;
  readonly status: string;
  /** The created date in the Provider's zone, `yyyy-MM-dd`. */
  readonly createdOn: string;
  readonly total: number;
  readonly jobId: string;
  readonly jobTitle: string;
  readonly customerName: string;
  readonly address?: string | undefined;
}

/** How a status shows: its word and the chip family. */
export interface DocumentStatusLook {
  readonly word: string;
  readonly family: StatusFamily;
}

/** What differs between the Estimates and the Invoices list. */
export interface DocumentKind {
  /** The route segment of the document under its Job: `/jobs/{jobId}/{path}/{id}`. */
  readonly path: 'estimates' | 'invoices';
  /** The word of the opened document's worded back: "‹ Estimates". */
  readonly returnLabel: string;
  readonly searchLabel: string;
  /** The search input's id, unique on the page. */
  readonly fieldId: string;
  /** The counter's words. */
  readonly noun: CounterNoun;
  readonly emptyTitle: string;
  readonly emptyText: string;
  /** The line of a search with no match. */
  readonly noMatch: (text: string) => string;
  readonly statusLook: (status: string) => DocumentStatusLook;
}

/**
 * How long the rows a tab read stay fresh on the page: a switch back to that tab within this time shows them again with
 * no request; after it, the tab reads again. A new visit to the screen always reads.
 */
export const LIST_FRESH_MS = 60_000;

/** How long a tab waits for its list: a read that has not answered by then shows "Couldn't load." with Try again. */
export const LIST_READ_TIMEOUT_MS = 15_000;

/** The counter's words: "6 estimates", "1 estimate found" (Story 4.13). */
export const ESTIMATE_NOUN: CounterNoun = { one: 'estimate', many: 'estimates' };

/** The counter's words: "3 invoices", "1 invoice found" (Story 5.5). */
export const INVOICE_NOUN: CounterNoun = { one: 'invoice', many: 'invoices' };

/** The Estimates tab (Story 4.13, layouts/estimates-list/). */
export const ESTIMATE_LIST: DocumentKind = {
  path: 'estimates',
  returnLabel: 'Estimates',
  searchLabel: 'Search estimates',
  fieldId: 'estimate-search',
  noun: ESTIMATE_NOUN,
  emptyTitle: 'No estimates yet.',
  emptyText: 'Tap Add estimate to create one.',
  noMatch: (text) => `No estimates found for '${text}'.`,
  statusLook: estimateStatusLook,
};

/** The Invoices tab (Story 5.5, layouts/invoices-list/). */
export const INVOICE_LIST: DocumentKind = {
  path: 'invoices',
  returnLabel: 'Invoices',
  searchLabel: 'Search invoices',
  fieldId: 'invoice-search',
  noun: INVOICE_NOUN,
  emptyTitle: 'No invoices yet.',
  emptyText: 'Tap Add invoice to create one.',
  noMatch: (text) => `No invoices found for '${text}'.`,
  statusLook: invoiceStatusLook,
};

/** The list of each tab of Estimates & Invoices. */
export const KIND_OF_TAB: Readonly<Record<DocumentTab, DocumentKind>> = {
  estimates: ESTIMATE_LIST,
  invoices: INVOICE_LIST,
};
