import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ItemRowData } from '../item-row-data';

/**
 * One catalog item in a list, shared by My Items and the Item picker (Design Note 2.4-T4b, section 4.1): the Type
 * badge, Item name, Unit price and Tax status in one tap target, and an end slot (`appItemRowEnd`) after it.
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it.
 */
@Component({
  selector: 'app-item-row',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemRow {
  readonly item = input.required<ItemRowData>();
  /** A tap on the row. */
  readonly pressed = output<void>();
}
