import {
  MAX_LENGTH,
  REQUIRED,
  ValidationError,
  metadata,
  schema,
  validate,
} from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import { CatalogItem, CatalogItemType, TaxStatus } from './catalog-item';

/** Mirror `CatalogItemRules` of the server (Design Note 2.4-T1a). */
export const ITEM_NAME_MAX_LENGTH = 100;
export const ITEM_UNIT_PRICE_MAX = 999_999.99;

/** The Add and Edit item form's model: what the Provider types and picks; `null` is nothing yet. */
export interface ItemModel {
  name: string;
  unitPrice: number | null;
  type: CatalogItemType | null;
  taxStatus: TaxStatus | null;
}

/**
 * The `kind` of each error of this form. A `server` error carries the text the server returned for the field; Signal
 * Forms drops it on the next change of the field's value.
 */
export const ITEM_ERROR = {
  nameRequired: 'itemNameRequired',
  nameTooLong: 'itemNameTooLong',
  nameInvalid: 'itemNameInvalid',
  priceRequired: 'itemPriceRequired',
  priceOutOfRange: 'itemPriceOutOfRange',
  typeRequired: 'itemTypeRequired',
  taxStatusRequired: 'itemTaxStatusRequired',
  server: 'server',
} as const;

/** The empty Add form: no name, no price, no Type and no Tax status picked. */
export function emptyItemModel(): ItemModel {
  return { name: '', unitPrice: null, type: null, taxStatus: null };
}

/** The values a saved item puts in the form. */
export function itemModelOf(item: CatalogItem | undefined): ItemModel {
  return item === undefined
    ? emptyItemModel()
    : { name: item.name, unitPrice: item.unitPrice, type: item.type, taxStatus: item.taxStatus };
}

/** The name as the server keeps it: trimmed, in the composed Unicode form (NFC). */
export function cleanItemName(value: string): string {
  return value.trim().normalize('NFC');
}

// CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029), as `CatalogItemRules`.
const LINE_BREAK = /[\r\n\u{85}\u{2028}\u{2029}]/u;

function error(kind: string, code: ApiProblemDetailsCode): ValidationError.WithoutFieldTree {
  return { kind, message: errorMessageFor(code) };
}

/** The Item name: required, one line, up to 100 characters after trimming; one error at most, as on the server. */
export function itemNameErrors(value: string): ValidationError.WithoutFieldTree[] {
  const name = cleanItemName(value);
  if (name.length === 0) {
    return [error(ITEM_ERROR.nameRequired, ApiProblemDetailsCode.Catalog_item_name_required)];
  }
  if (LINE_BREAK.test(name)) {
    return [error(ITEM_ERROR.nameInvalid, ApiProblemDetailsCode.Catalog_item_name_invalid)];
  }
  return name.length > ITEM_NAME_MAX_LENGTH
    ? [error(ITEM_ERROR.nameTooLong, ApiProblemDetailsCode.Catalog_item_name_too_long)]
    : [];
}

/** The Unit price: required, from $0.00 to $999,999.99 with at most 2 decimal places. */
export function unitPriceErrors(value: number | null): ValidationError.WithoutFieldTree[] {
  if (value === null) {
    return [error(ITEM_ERROR.priceRequired, ApiProblemDetailsCode.Catalog_item_price_required)];
  }
  const cents = value * 100;
  const valid =
    Number.isFinite(value) &&
    value >= 0 &&
    value <= ITEM_UNIT_PRICE_MAX &&
    Math.abs(Math.round(cents) - cents) < 1e-6;
  return valid
    ? []
    : [error(ITEM_ERROR.priceOutOfRange, ApiProblemDetailsCode.Catalog_item_price_out_of_range)];
}

/** Type: Service or Material must be picked. */
export function itemTypeErrors(value: CatalogItemType | null): ValidationError.WithoutFieldTree[] {
  return value === null
    ? [error(ITEM_ERROR.typeRequired, ApiProblemDetailsCode.Catalog_item_type_required)]
    : [];
}

/** Tax status: Taxable or Not taxable must be picked. */
export function taxStatusErrors(value: TaxStatus | null): ValidationError.WithoutFieldTree[] {
  return value === null
    ? [error(ITEM_ERROR.taxStatusRequired, ApiProblemDetailsCode.Catalog_item_tax_status_required)]
    : [];
}

/** The client rules of the Add and Edit item form (mirror of the server rules), as a Signal Forms schema. */
export const itemSchema = schema<ItemModel>((path) => {
  // Sets `required` on the inputs (the `*` is hidden from screen readers); the texts are the validators' below.
  metadata(path.name, REQUIRED, () => true);
  metadata(path.unitPrice, REQUIRED, () => true);
  // `maxlength` on the input, so a phone keyboard can't type more; the text is the validator's below.
  metadata(path.name, MAX_LENGTH, () => ITEM_NAME_MAX_LENGTH);
  validate(path.name, ({ value }) => itemNameErrors(value()));
  validate(path.unitPrice, ({ value }) => unitPriceErrors(value()));
  validate(path.type, ({ value }) => itemTypeErrors(value()));
  validate(path.taxStatus, ({ value }) => taxStatusErrors(value()));
});
