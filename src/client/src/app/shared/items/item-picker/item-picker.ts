import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ItemPickerResult, PickerItem } from './item-picker-result';

/**
 * The Item picker sheet (Design Note 2.5-T1b, section 4.1; Story 2.5): the shared sheet "Add item" where the Provider
 * selects one or several items from My Items and adds them to an estimate or an invoice.
 *
 * - The field "Search items" filters the rows with `searchItems`; the rows come in My Items order (`compareItemNames`).
 * - Each row is a checkbox (`aria-checked`); a tap selects or unselects it. The selection keeps its tap order and
 *   survives a search.
 * - The footer button reads **Add new item** with nothing selected, **Add 1 item** or **Add N items** otherwise.
 * - **Add N items** emits `done` with `added`; ✕, Esc and the scrim emit `closed`.
 * - "No items found." for a search with no match; "No items yet" and "Add your first item." for an empty list.
 *
 * Stub for 2.5-T1b; 2.5-T1c builds it.
 */
@Component({
  selector: 'app-item-picker',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemPicker {
  /** The Provider's items, in any order; the caller loads them. */
  readonly items = input.required<readonly PickerItem[]>();

  /** The selected items were added, or the picker was closed. The caller removes the picker on either. */
  readonly done = output<ItemPickerResult>();
}
