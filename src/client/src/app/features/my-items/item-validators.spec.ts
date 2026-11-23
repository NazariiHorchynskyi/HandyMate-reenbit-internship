import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { CatalogItemType, TaxStatus } from './catalog-item';
import {
  cleanItemName,
  emptyItemModel,
  itemModelOf,
  itemNameErrors,
  itemTypeErrors,
  taxStatusErrors,
  unitPriceErrors,
} from './item-validators';

const messages = (errors: { message?: string }[]) => errors.map((e) => e.message);

describe('item validators', () => {
  describe('itemNameErrors', () => {
    it.each(['', '   '])('asks for a name when it is %j', (value) => {
      expect(messages(itemNameErrors(value))).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_required],
      ]);
    });

    it('accepts 100 characters after trimming and refuses 101', () => {
      expect(itemNameErrors(`  ${'a'.repeat(100)}  `)).toEqual([]);
      expect(messages(itemNameErrors('a'.repeat(101)))).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_too_long],
      ]);
    });

    it.each(['a\nb', 'a\rb', 'a\u{85}b', 'a\u{2028}b', 'a\u{2029}b'])(
      'refuses a line break in %j',
      (value) => {
        expect(messages(itemNameErrors(value))).toEqual([
          ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_invalid],
        ]);
      },
    );

    it('accepts any other characters', () => {
      expect(itemNameErrors('3/4" pipe, #2 – café')).toEqual([]);
    });
  });

  describe('unitPriceErrors', () => {
    it('asks for a price when there is none', () => {
      expect(messages(unitPriceErrors(null))).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_price_required],
      ]);
    });

    it.each([0, 0.01, 80.25, 999_999.99])('accepts %d', (value) => {
      expect(unitPriceErrors(value)).toEqual([]);
    });

    it.each([-0.01, 1_000_000, 80.255])('refuses %d', (value) => {
      expect(messages(unitPriceErrors(value))).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_price_out_of_range],
      ]);
    });
  });

  it('asks for a Type and a Tax status until one is picked', () => {
    expect(messages(itemTypeErrors(null))).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_type_required],
    ]);
    expect(itemTypeErrors(CatalogItemType.Material)).toEqual([]);
    expect(messages(taxStatusErrors(null))).toEqual([
      ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_tax_status_required],
    ]);
    expect(taxStatusErrors(TaxStatus.NotTaxable)).toEqual([]);
  });

  it('cleans a name like the server: trimmed ends, composed form', () => {
    expect(cleanItemName('  Cafe\u{301} visit ')).toBe('Café visit');
  });

  it('builds the model of Add empty and of Edit from the item', () => {
    expect(emptyItemModel()).toEqual({ name: '', unitPrice: null, type: null, taxStatus: null });
    expect(
      itemModelOf({
        id: 'id',
        name: 'AC repair',
        unitPrice: 85,
        type: CatalogItemType.Service,
        taxStatus: TaxStatus.Taxable,
        version: 2,
      }),
    ).toEqual({
      name: 'AC repair',
      unitPrice: 85,
      type: CatalogItemType.Service,
      taxStatus: TaxStatus.Taxable,
    });
  });
});
