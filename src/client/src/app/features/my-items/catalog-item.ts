/** Whether a catalog item is work the Provider does or a thing they supply. Same names and values as NSwag generates. */
export enum CatalogItemType {
  Service = 'Service',
  Material = 'Material',
}

/** Whether sales tax applies to a catalog item. Same names and values as NSwag generates. */
export enum TaxStatus {
  Taxable = 'Taxable',
  NotTaxable = 'NotTaxable',
}

/**
 * One item of the Provider's price catalog, as `GET /api/catalog-items` returns it (Design Note 2.4-T4b, section 4.1).
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it: a hand copy of the server contract until the generated client has it, then a
 * re-export of the generated types.
 */
export interface CatalogItem {
  id: string;
  name: string;
  unitPrice: number;
  type: CatalogItemType;
  taxStatus: TaxStatus;
  version: number;
}
