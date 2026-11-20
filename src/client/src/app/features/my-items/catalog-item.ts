import { CatalogItemResponse } from '../../api/generated/api-client';

/**
 * The item type and tax status, and one item of the Provider's price catalog, as `GET /api/catalog-items` returns it:
 * the generated types (Design Note 2.4-T4b, section 4.1; swapped in by 2.4-T4c). The Item name, Unit price, Type and Tax
 * status are what the Provider sees; `version` goes back with an edit.
 */
export { CatalogItemType, TaxStatus } from '../../api/generated/api-client';
export type CatalogItem = CatalogItemResponse;
