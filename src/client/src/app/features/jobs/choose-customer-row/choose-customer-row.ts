import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CustomerListItemResponse } from '../../../api/generated/api-client';
import { formatPhone } from '../../../shared/formatting/phone';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * One row of Choose customer (Design Note 3.2-T2c, 4.5; drawn in 3.2-T2a): one tap target with the name, the email
 * and one phone formatted as `(555) 234-5678`, each on its own line, and ›. No phone, no third line; never the
 * Address. The phone is the one that matched the search, else the first (`matchCustomers`), passed in as `phone`.
 */
@Component({
  selector: 'app-choose-customer-row',
  imports: [Icon],
  template: `
    <button class="row" type="button" (click)="pressed.emit()">
      <span class="text">
        <span class="name">{{ customer().name }}</span>
        <span class="meta">{{ customer().email }}</span>
        @if (phoneText(); as shown) {
          <span class="meta">{{ shown }}</span>
        }
      </span>
      <app-icon name="chevron-right" />
    </button>
  `,
  styleUrl: './choose-customer-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseCustomerRow {
  readonly customer = input.required<CustomerListItemResponse>();
  /** The phone to show, 10 digits; none for a Customer without a phone. */
  readonly phone = input<string>();

  /** The row was tapped. */
  readonly pressed = output<void>();

  protected readonly phoneText = computed(() => {
    const phone = this.phone();
    return phone ? formatPhone(phone) : null;
  });
}
