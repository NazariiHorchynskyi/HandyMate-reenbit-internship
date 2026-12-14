import { CatalogItemType } from '../../api/generated/api-client';
import { DocumentLineItem, isRowOf, newRowId, taxChanged } from './document-views';

const ROW = {
  id: 'row-1',
  name: 'Hedge trimming',
  unitPrice: 120,
  type: CatalogItemType.Service,
  taxable: false,
  quantity: 2,
} as unknown as DocumentLineItem;

const ITEM = {
  name: 'Hedge trimming',
  unitPrice: 120,
  type: CatalogItemType.Service,
  taxStatus: 'NotTaxable',
} as never;

describe('isRowOf', () => {
  it('matches an item with the same name, price, type and tax status', () => {
    expect(isRowOf(ROW, ITEM)).toBe(true);
  });

  it.each([
    ['name', { name: 'Other' }],
    ['price', { unitPrice: 121 }],
    ['type', { type: CatalogItemType.Material }],
    ['tax status', { taxStatus: 'Taxable' }],
  ])('does not match when the %s differs', (_label, change) => {
    expect(isRowOf(ROW, { ...(ITEM as object), ...change } as never)).toBe(false);
  });

  it('maps Taxable to taxable', () => {
    expect(
      isRowOf({ ...ROW, taxable: true }, { ...(ITEM as object), taxStatus: 'Taxable' } as never),
    ).toBe(true);
  });
});

describe('taxChanged', () => {
  const TAXABLE = { ...ROW, taxable: true };
  const SAVED = { taxName: 'Sales tax', taxRate: 8.25 };
  const CURRENT = { name: 'Sales tax', rate: 8.25 };

  it('is false when the saved and the current rate and name are the same', () => {
    expect(taxChanged([TAXABLE], SAVED, CURRENT)).toBe(false);
  });

  it('is true when the rate differs', () => {
    expect(taxChanged([TAXABLE], SAVED, { ...CURRENT, rate: 10 })).toBe(true);
  });

  it('is true when the name differs, and when only one side has a name', () => {
    expect(taxChanged([TAXABLE], SAVED, { ...CURRENT, name: 'State tax' })).toBe(true);
    expect(taxChanged([TAXABLE], SAVED, { rate: 8.25 })).toBe(true);
    expect(taxChanged([TAXABLE], { taxRate: 8.25 }, CURRENT)).toBe(true);
  });

  it('is false when the rate is now 0: it cannot be saved with a Taxable row', () => {
    expect(taxChanged([TAXABLE], SAVED, { rate: 0 })).toBe(false);
  });

  it('is false with no Taxable row, whatever the rates', () => {
    expect(taxChanged([ROW], { taxName: undefined, taxRate: undefined }, { rate: 10 })).toBe(false);
    expect(taxChanged([], SAVED, { ...CURRENT, rate: 10 })).toBe(false);
  });

  it('is false until the Estimate and the profile are both read', () => {
    expect(taxChanged([TAXABLE], undefined, CURRENT)).toBe(false);
    expect(taxChanged([TAXABLE], SAVED, null)).toBe(false);
    expect(taxChanged([TAXABLE], SAVED, undefined)).toBe(false);
  });
});

describe('newRowId', () => {
  it('gives a different id each time', () => {
    expect(newRowId()).not.toBe(newRowId());
  });
});
