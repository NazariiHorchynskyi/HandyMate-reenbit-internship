import { CatalogItemResponse } from '../../api/generated/api-client';

/**
 * The item type and tax status, and one item of the Provider's price catalog, as `GET /api/catalog-items` returns it:
 * the generated types (Design Note 2.4-T4b, section 4.1; swapped in by 2.4-T4c). The Item name, Unit price, Type and Tax
 * status are what the Provider sees; `version` goes back with an edit.
 */
export { CatalogItemType, TaxStatus } from '../../api/generated/api-client';
export type CatalogItem = CatalogItemResponse;

/**
 * The bodies the Add and Edit item form sends (Design Note 2.4-T5b, section 4.1): the generated request types, so the
 * tests import item types from this file only. An update also carries the `version` the form last saw.
 */
export type {
  CreateCatalogItemRequest,
  UpdateCatalogItemRequest,
} from '../../api/generated/api-client';
