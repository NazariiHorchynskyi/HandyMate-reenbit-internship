import { ActivatedRouteSnapshot } from '@angular/router';
import { CatalogItemType, CreateEstimateItemRequest } from '../../api/generated/api-client';
import { ESTIMATE_ITEM_QUANTITY_MAX } from '../../api/generated/api-limits';
import { ESTIMATES_LIST_URL } from '../../shared/estimates/estimate-urls';
import { ReturnTarget, returnTargetOf } from '../../shared/history/return-target';
import { ItemRowData } from '../../shared/items/item-row-data';

/** "Couldn't load…" of a failed read on the Estimate screens, with Try again (the Job screen's wording). */
export const ESTIMATE_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** "+" stopped at the largest quantity (Design Note 4.2-T3, decision 8): a client-only text, shown under the row. */
export const QUANTITY_MAX_MESSAGE = `You can add up to ${ESTIMATE_ITEM_QUANTITY_MAX} of one item.`;

/**
 * A Line item as the Estimate sheet holds it (Design Note 4.2-T3, decision A): the request's fields and a local `id`
 * that tracks the row. A saved Estimate's item (`EstimateItemResponse`) has this shape, so the read-only screen passes
 * its items as they are. The id is never sent: `requestItemsOf` drops it.
 */
export interface EstimateLineItem {
  readonly id: string;
  readonly name: string;
  readonly unitPrice: number;
  readonly type: CatalogItemType;
  readonly taxable: boolean;
  readonly quantity: number;
}

/** A new row from an item the picker returned: quantity 1, `taxable` from its tax status. */
export function lineItemOf(item: ItemRowData, id: string): EstimateLineItem {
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
export function isRowOf(row: EstimateLineItem, item: ItemRowData): boolean {
  return (
    row.name === item.name &&
    row.unitPrice === item.unitPrice &&
    row.type === item.type &&
    row.taxable === (item.taxStatus === 'Taxable')
  );
}

/** The request's items, in the order of the rows, with no local id. */
export function requestItemsOf(items: readonly EstimateLineItem[]): CreateEstimateItemRequest[] {
  return items.map(({ name, unitPrice, type, taxable, quantity }) => ({
    name,
    unitPrice,
    type,
    taxable,
    quantity,
  }));
}

/** "Couldn't delete…" of a failed Delete of an Estimate, with Try again (Design Note 4.4-T2, decision 7; the Job's and My Items' failure banners say "Couldn't save…" instead). */
export const ESTIMATE_DELETE_ERROR_MESSAGE = "Couldn't delete. Check your signal and try again.";

/** The rows have the same Line items in the same order (name, price, kind, tax status and quantity; local ids don't count). */
export function sameItems(a: readonly EstimateLineItem[], b: readonly EstimateLineItem[]): boolean {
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

/** The For card of the new Estimate form opened from the Estimates list before a Job is chosen (Design Note 4.14-T1). */
export const CUSTOMER_AFTER_JOB_TEXT = "Customer's data appears after Job is chosen.";

/**
 * The toast when Save from the Estimates list is refused because the chosen Job was taken or changed meanwhile
 * (`estimate.already_exists`, `job.locked`, `job.completed_locked`, `job.invoiced`; Design Note 4.14-T1, data flow 7).
 */
export const JOB_TAKEN_MESSAGE = "That job can't take an estimate any more. Choose another job.";

/** The return target the new Estimate form from the Estimates list was opened with, else the list as "Estimates". */
export function listOriginOf(state: unknown): ReturnTarget {
  return returnTargetOf(state) ?? { label: 'Estimates', url: ESTIMATES_LIST_URL };
}

/** The return target the screen was opened with, else the Job of the URL as "Job" (Design Note 4.4-T2, decision 3). */
export function originOf(state: unknown, jobId: string): ReturnTarget {
  return returnTargetOf(state) ?? { label: 'Job', url: jobUrlOf(jobId) };
}

/** The route parameter `name` of `route` or of a route above it (`jobId` is on `jobs/:jobId/estimates`). */
export function routeParam(route: ActivatedRouteSnapshot, name: string): string {
  for (let at: ActivatedRouteSnapshot | null = route; at; at = at.parent) {
    const value = at.paramMap.get(name);
    if (value) {
      return value;
    }
  }
  return '';
}

/** The Job screen of `jobId`: where "‹ Job" goes. */
export function jobUrlOf(jobId: string): string {
  return `/jobs/${jobId}`;
}

/** The edit form of the Estimate `id` of the Job `jobId`. */
export function estimateEditUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/estimates/${id}/edit`;
}

/**
 * The route `data` key that turns the edit form into the revise form (`:id/revise`). One constant for the route and the
 * page: a mistyped key would quietly open the edit form, with Delete.
 */
export const REVISE_DATA_KEY = 'revise';

/** The revise form of the Rejected Estimate `id` of the Job `jobId`. */
export function estimateReviseUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/estimates/${id}/revise`;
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
