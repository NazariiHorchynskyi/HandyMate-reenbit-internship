import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CatalogItemType, CreateEstimateItemRequest } from '../../../api/generated/api-client';
import { formatCurrency } from '../../../shared/formatting/currency';

/**
 * One Line item on the Estimate sheet, read-only (Design Note 4.1-T2 build, decision 3): the look of the My Items row
 * (`shared/items/item-row`) without its button: the S or M badge (named Service or Material), the name, the unit price
 * and the Taxable or Not taxable chip. The editable row comes with the picker of 4.2.
 */
@Component({
  selector: 'app-estimate-line',
  template: `
    <div class="row">
      <span class="badge" role="img" [attr.aria-label]="type()">{{ badge() }}</span>
      <span class="name">{{ item().name }}</span>
      <span class="price">{{ price() }}</span>
      <span class="tax" [class.taxable]="taxable()">{{
        taxable() ? 'Taxable' : 'Not taxable'
      }}</span>
    </div>
  `,
  styleUrl: './estimate-line.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateLine {
  readonly item = input.required<CreateEstimateItemRequest>();

  private readonly service = computed(() => this.item().type === CatalogItemType.Service);
  protected readonly badge = computed(() => (this.service() ? 'S' : 'M'));
  protected readonly type = computed(() => (this.service() ? 'Service' : 'Material'));
  protected readonly price = computed(() => formatCurrency(this.item().unitPrice ?? 0));
  protected readonly taxable = computed(() => this.item().taxable === true);
}
