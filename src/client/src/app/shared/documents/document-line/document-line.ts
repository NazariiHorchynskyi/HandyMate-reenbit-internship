import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CatalogItemType } from '../../../api/generated/api-client';
import {
  ESTIMATE_ITEM_QUANTITY_MAX,
  ESTIMATE_ITEM_QUANTITY_MIN,
} from '../../../api/generated/api-limits';
import { formatCurrency } from '../../formatting/currency';
import { Icon } from '../../ui/icon/icon';
import { DocumentLineItem, QUANTITY_MAX_MESSAGE } from '../document-views';

/** Makes the ids of the quantity message unique, so rows with the same item can share a page. */
let nextId = 1;

/**
 * One Line item row on the document sheet of an Estimate or an Invoice (Design Notes 4.1-T2 build, decision 3, and 4.2-T3, decisions E and 9;
 * layouts `layouts/estimate-line-items/form_items_added`, `form_quantity`, `form_quantity_max`,
 * `form_large_text`): one white card in the look of the My Items row and the Item picker row, without a button over it:
 * the S or M badge (named Service or Material), the name, and the unit price with the Taxable or Not taxable chip.
 * The badge is amber for Service and blue for Material on every row, as the picker (Design Note 5.3-T2, decision 7;
 * BUG-017). On the form (`editable`) the chip is under the price. A saved row follows the BA mockup (Design Note
 * 4.4-T2, decision 10): the price with its quantity ("$65.00 × 2", so the rows add up to the Subtotal) and the chip at
 * the right end of that line.
 *
 * `editable` (the document form) adds ✕ in the top-right corner and the − / + stepper under it. − is inactive at the
 * smallest quantity, + at the largest, where "You can add up to 999 of one item." shows under the row. Both buttons
 * are `aria-disabled` (a tap does nothing), so the focus stays where it is. The row only reports: `quantityChange`
 * gives the new quantity, `removed` the ✕; the sheet changes its list. No line total is shown (decision 9).
 */
@Component({
  selector: 'app-document-line',
  imports: [Icon],
  templateUrl: './document-line.html',
  styleUrl: './document-line.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentLine {
  readonly item = input.required<DocumentLineItem>();
  /** The document form (an Estimate or an Invoice): ✕ and the stepper show. */
  readonly editable = input(false);

  /** + or −: the new quantity (never outside the limits). */
  readonly quantityChange = output<number>();
  /** ✕: the Provider removed the row. */
  readonly removed = output<void>();

  protected readonly limitId = `app-document-line-limit-${nextId++}`;
  protected readonly limitText = QUANTITY_MAX_MESSAGE;

  protected readonly service = computed(() => this.item().type === CatalogItemType.Service);
  protected readonly badge = computed(() => (this.service() ? 'S' : 'M'));
  protected readonly type = computed(() => (this.service() ? 'Service' : 'Material'));
  protected readonly price = computed(() => formatCurrency(this.item().unitPrice ?? 0));
  protected readonly taxable = computed(() => this.item().taxable === true);
  protected readonly atMin = computed(() => this.item().quantity <= ESTIMATE_ITEM_QUANTITY_MIN);
  protected readonly atMax = computed(() => this.item().quantity >= ESTIMATE_ITEM_QUANTITY_MAX);

  protected decrease(): void {
    if (!this.atMin()) {
      this.quantityChange.emit(this.item().quantity - 1);
    }
  }

  protected increase(): void {
    if (!this.atMax()) {
      this.quantityChange.emit(this.item().quantity + 1);
    }
  }
}
