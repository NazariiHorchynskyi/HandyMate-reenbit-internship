/**
 * What the shared item row shows of a catalog item. String literals, so a feature's string enum value fits and
 * `shared/` never imports a feature or the generated client (Design Note 2.4-T4b, section 4.1).
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it.
 */
export interface ItemRowData {
  readonly name: string;
  readonly unitPrice: number;
  readonly type: 'Service' | 'Material';
  readonly taxStatus: 'Taxable' | 'NotTaxable';
}
