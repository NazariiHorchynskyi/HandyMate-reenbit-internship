import { Named } from '../../formatting/name-order';
import { ItemRowData } from '../item-row-data';

/**
 * A catalog item as the Item picker takes it: id, name, unit price, type and tax status. A feature's catalog item fits
 * it, so `shared/` never imports a feature (Design Note 2.5-T1b, section 4.1).
 */
export type PickerItem = ItemRowData & Named;

/**
 * What the Item picker returns to its caller (Design Notes 2.5-T1b, section 4.1, and 4.2-T2 build):
 *
 * - `added`: **Save** was tapped. The ticked items in the order they were tapped, each with exactly name, unit price,
 *   type and tax status (no id). An item made with Add new item (2.5-T2c) is among them while ticked: as saved in My
 *   Items or, with Save to My Items unchecked, as typed (Design Note 4.2-T2 build, review fixes).
 * - `closed`: **Cancel**, ✕, Esc or the scrim. Nothing is returned.
 *
 * On either result the caller removes the picker.
 */
export type ItemPickerResult = { kind: 'added'; items: ItemRowData[] } | { kind: 'closed' };
