import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatCurrency } from '../../formatting/currency';
import { ItemRowData } from '../item-row-data';

/**
 * One catalog item in a list, shared by My Items and the Item picker (Design Note 2.4-T4b, section 4.1; built in
 * 2.4-T4c after `layouts/my-items/my_items_list_360.png`): a white card with one tap target, `button.main`, and an end
 * slot (`appItemRowEnd`) after it, never inside it (a button cannot hold a button). The button holds the Type badge
 * (S or M, named Service or Material), the Item name (wraps in full), the Unit price, and the Tax status chip on the
 * price line at the right. While the button is pressed the whole card is outlined in blue.
 *
 * Up to about 20 rem wide (a narrow phone, or large text) the chip drops under the price, so nothing is cut or
 * overlapped.
 */
@Component({
  selector: 'app-item-row',
  template: `
    <button
      class="main"
      type="button"
      [attr.role]="selected() === undefined ? null : 'checkbox'"
      [attr.aria-checked]="selected() ?? null"
      [attr.aria-disabled]="disabled() ? 'true' : null"
      (click)="press()"
    >
      <span
        class="badge"
        role="img"
        [class.service]="item().type === 'Service'"
        [attr.aria-label]="item().type"
        >{{ badge() }}</span
      >
      <span class="name">{{ item().name }}</span>
      <span class="price">{{ price() }}</span>
      <span class="tax" [class.taxable]="item().taxStatus === 'Taxable'">{{ tax() }}</span>
      @if (disabled()) {
        <span class="sr-only">Already added</span>
      }
    </button>
    <ng-content select="[appItemRowEnd]" />
  `,
  styleUrl: './item-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemRow {
  readonly item = input.required<ItemRowData>();
  /** The Item picker sets it: the row is a checkbox. Not set (My Items): no role, nothing changes. */
  readonly selected = input<boolean | undefined>(undefined);
  /**
   * The row can't be chosen (the Item picker: the item is already on the Estimate): grey, `aria-disabled`, read as
   * "Already added", and a tap does nothing.
   */
  readonly disabled = input(false);
  /** A tap on the row (never while `disabled`). */
  readonly pressed = output<void>();

  protected press(): void {
    if (!this.disabled()) {
      this.pressed.emit();
    }
  }

  protected readonly badge = computed(() => (this.item().type === 'Service' ? 'S' : 'M'));
  protected readonly price = computed(() => formatCurrency(this.item().unitPrice));
  protected readonly tax = computed(() =>
    this.item().taxStatus === 'Taxable' ? 'Taxable' : 'Not taxable',
  );
}
