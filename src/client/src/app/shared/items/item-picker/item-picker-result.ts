import { ItemRowData } from '../item-row-data';
import { NamedItem } from '../item-search';

/**
 * A catalog item as the Item picker takes it: id, name, unit price, type and tax status. A feature's catalog item fits
 * it, so `shared/` never imports a feature (Design Note 2.5-T1b, section 4.1).
 */
export type PickerItem = ItemRowData & NamedItem;

/**
 * What the Item picker returns to its caller (Design Note 2.5-T1b, section 4.1):
 *
 * - `added`: **Add N items** was tapped. The selected items in the order they were tapped, each with exactly name, unit
 *   price, type and tax status (no id). Or Save in the Add new item form (2.5-T2c): that one item, as saved in My Items
 *   or, with Save to My Items unchecked, as typed.
 * - `closed`: ✕, Esc or the scrim. Nothing is returned.
 *
 * On either result the caller removes the picker.
 */
export type ItemPickerResult = { kind: 'added'; items: ItemRowData[] } | { kind: 'closed' };
