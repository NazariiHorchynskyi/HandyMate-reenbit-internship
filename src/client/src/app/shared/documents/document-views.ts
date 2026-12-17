import { ERROR_MESSAGES } from '../../api/error-messages';
import {
  ApiProblemDetailsCode,
  CatalogItemType,
  LineItemRequest,
} from '../../api/generated/api-client';
import { ESTIMATE_ITEMS_MAX, ESTIMATE_ITEM_QUANTITY_MAX } from '../../api/generated/api-limits';
import { ESTIMATES_LIST_URL, INVOICES_LIST_URL } from '../estimates/estimate-urls';
import { ReturnTarget, returnTargetOf } from '../history/return-target';
import { ItemRowData } from '../items/item-row-data';
import { DocumentTaxSettings } from './document-money';

/** The document a form or a sheet is for (Design Note 5.2-T2, decision 2). */
export type DocumentKind = 'estimate' | 'invoice';

/**
 * The route `data` key that makes the document form an Invoice form (`'invoice'`); any other value, or none, is an
 * Estimate form. One constant for the route and the page, as `REVISE_DATA_KEY`. A route sets it with `kindData` and
 * the page reads it with `kindOf`, so the value is a `DocumentKind` on both sides.
 */
export const KIND_DATA_KEY = 'kind';

/** The route `data` of a document form for `kind`: `{ kind }`, typed. */
export function kindData(kind: DocumentKind): { readonly [KIND_DATA_KEY]: DocumentKind } {
  return { [KIND_DATA_KEY]: kind };
}

/** The document of a route's `data`: `'invoice'` when `kindData('invoice')` set it, else `'estimate'`. */
export function kindOf(data: Readonly<Record<string, unknown>>): DocumentKind {
  return data[KIND_DATA_KEY] === 'invoice' ? 'invoice' : 'estimate';
}

/**
 * The row limit of an Invoice (Design Note 5.2-T2, decision 1); an Estimate's is the server's `estimate.too_many_items`
 * text. The server has one limit for both documents.
 */
const INVOICE_ITEMS_LIMIT_MESSAGE = `An invoice can have up to ${ESTIMATE_ITEMS_MAX} items.`;

/**
 * The row limit in the words of `kind`: "An estimate can have up to 20 items." or "An invoice can have up to 20
 * items." The one source of the text under an inactive Choose items, in the Item picker after a refused tap (BUG-022)
 * and in the banner of a Save the server refused for too many items.
 */
export function itemsLimitMessageOf(kind: DocumentKind): string {
  return kind === 'invoice'
    ? INVOICE_ITEMS_LIMIT_MESSAGE
    : ERROR_MESSAGES[ApiProblemDetailsCode.Estimate_too_many_items];
}

/** "Couldn't load…" of a failed read on the document screens and forms, with Try again (the Job screen's wording). */
export const DOCUMENT_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/**
 * The failed load of a new form from a Job whose Job was deleted, when the way back to the Job did not happen (#634):
 * the Job screen's own words for a deleted Job, which `shared/` cannot import from `features/jobs/`.
 */
export const JOB_DELETED_MESSAGE = 'This job no longer exists.';

/** "+" stopped at the largest quantity (Design Note 4.2-T3, decision 8): a client-only text, shown under the row. */
export const QUANTITY_MAX_MESSAGE = `You can add up to ${ESTIMATE_ITEM_QUANTITY_MAX} of one item.`;

/**
 * A Line item as the document sheet holds it, on an Estimate or an Invoice (Design Note 4.2-T3, decision A): the request's fields and a local `id`
 * that tracks the row. A saved Estimate's item (`EstimateItemResponse`) has this shape, so the read-only screen passes
 * its items as they are. The id is never sent: `requestItemsOf` drops it.
 */
export interface DocumentLineItem {
  readonly id: string;
  readonly name: string;
  readonly unitPrice: number;
  readonly type: CatalogItemType;
  readonly taxable: boolean;
  readonly quantity: number;
}

/** A new row from an item the picker returned: quantity 1, `taxable` from its tax status. */
export function lineItemOf(item: ItemRowData, id: string): DocumentLineItem {
  return {
    id,
    name: item.name,
    unitPrice: item.unitPrice,
    type: item.type === 'Service' ? CatalogItemType.Service : CatalogItemType.Material,
    taxable: item.taxStatus === 'Taxable',
    quantity: 1,
  };
}

/**
 * The row was made from this catalog item: the same name, unit price, type and tax status (the picker returns no id,
 * and a row is a copy). Two catalog items that match in all four look the same on the screen, so they count as one.
 */
export function isRowOf(row: DocumentLineItem, item: ItemRowData): boolean {
  return (
    row.name === item.name &&
    row.unitPrice === item.unitPrice &&
    row.type === item.type &&
    row.taxable === (item.taxStatus === 'Taxable')
  );
}

/** The request's items, in the order of the rows, with no local id. */
export function requestItemsOf(items: readonly DocumentLineItem[]): LineItemRequest[] {
  return items.map(({ name, unitPrice, type, taxable, quantity }) => ({
    name,
    unitPrice,
    type,
    taxable,
    quantity,
  }));
}

// Estimate-only, so it keeps its name: only an Estimate has Delete on the document form.
/** "Couldn't delete…" of a failed Delete of an Estimate, with Try again (Design Note 4.4-T2, decision 7; the Job's and My Items' failure banners say "Couldn't save…" instead). */
export const ESTIMATE_DELETE_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** The rows have the same Line items in the same order (name, price, kind, tax status and quantity; local ids don't count). */
export function sameItems(a: readonly DocumentLineItem[], b: readonly DocumentLineItem[]): boolean {
  return (
    a.length === b.length &&
    a.every((row, index) => {
      const other = b[index];
      return (
        row.name === other.name &&
        row.unitPrice === other.unitPrice &&
        row.type === other.type &&
        row.taxable === other.taxable &&
        row.quantity === other.quantity
      );
    })
  );
}

/**
 * The Provider's tax name or rate in Settings is no longer the one a saved document carries (BUG-021). The server
 * copies both again at each edit, so the edit form counts the difference as a change: Save is active and Cancel asks
 * "Discard changes?". A saved document with no Taxable row has no stored tax (`taxRate` is null), so a rate that
 * changed means nothing to it and it never counts; a current rate of 0 never counts either. `current` is `null` until the profile is read.
 */
export function taxChanged(
  items: readonly DocumentLineItem[],
  saved: { readonly taxName?: string; readonly taxRate?: number } | undefined,
  current: DocumentTaxSettings | null | undefined,
): boolean {
  // A rate of 0 cannot be saved with a Taxable row (Save only opens "Set up tax rate"), so it is no change to offer.
  if (!saved || !current || !current.rate || !items.some((row) => row.taxable)) {
    return false;
  }
  return (saved.taxRate ?? 0) !== current.rate || (saved.taxName ?? '') !== (current.name ?? '');
}

/** The For card of the new Estimate form opened from the Estimates list before a Job is chosen (Design Note 4.14-T1). */
export const CUSTOMER_AFTER_JOB_TEXT = "Customer's data appears after Job is chosen.";

/**
 * The toast when Save from the Estimates list is refused because the chosen Job was taken or changed meanwhile
 * (`estimate.already_exists`, `job.locked`, `job.completed_locked`, `job.invoiced`; Design Note 4.14-T1, data flow 7),
 * and from the Invoices list when it was taken, changed or deleted (`invoice.already_exists`, `invoice.estimate_exists`,
 * `job.locked`, `job.completed_locked`, `404 resource.not_found`; Design Note 5.6-T1, data flow 6; `job.invoiced` counts
 * too, as one of the locked codes the Estimate form shares), by the document.
 */
export const JOB_TAKEN_MESSAGE: Readonly<Record<DocumentKind, string>> = {
  estimate: "That job can't take an estimate any more. Choose another job.",
  invoice: "That job can't take an invoice any more. Choose another job.",
};

/**
 * The return target the new form from the Estimates or the Invoices list was opened with, else that list as "Estimates"
 * or "Invoices" by the document `kind`.
 */
export function listOriginOf(state: unknown, kind: DocumentKind = 'estimate'): ReturnTarget {
  return (
    returnTargetOf(state) ??
    (kind === 'invoice'
      ? { label: 'Invoices', url: INVOICES_LIST_URL }
      : { label: 'Estimates', url: ESTIMATES_LIST_URL })
  );
}

/**
 * The route `data` key that turns the edit form into the revise form (`:id/revise`). One constant for the route and the
 * page: a mistyped key would quietly open the edit form, with Delete.
 */
export const REVISE_DATA_KEY = 'revise';

/** The Invoice screen of the Invoice `id` of the Job `jobId`. */
export function invoiceUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/invoices/${id}`;
}

/** The revise form of the Rejected Invoice `id` of the Job `jobId` (the route `:id/revise` of `INVOICES_ROUTES`). */
export function invoiceReviseUrlOf(jobId: string, id: string): string {
  return `${invoiceUrlOf(jobId, id)}/revise`;
}

/** The read-only screen of the Estimate `id` of the Job `jobId`. */
export function estimateUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/estimates/${id}`;
}

let lastRowId = 0;

/** A new client-only row id (`row-1`, `row-2`, …), unique in the whole app, so rows kept across a page are never confused with new ones. */
export function newRowId(): string {
  return `row-${++lastRowId}`;
}
