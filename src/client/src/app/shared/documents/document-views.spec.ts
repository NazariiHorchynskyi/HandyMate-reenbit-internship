import { CatalogItemType } from '../../api/generated/api-client';
import { DocumentLineItem, isRowOf, newRowId } from './document-views';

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

describe('newRowId', () => {
  it('gives a different id each time', () => {
    expect(newRowId()).not.toBe(newRowId());
  });
});
