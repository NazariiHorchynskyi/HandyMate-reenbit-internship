import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CustomerListItemResponse } from '../../../api/generated/api-client';

/**
 * Stub for 3.2-T2b; 3.2-T2c builds it. One row of Choose customer, one tap target: the name, the email and one phone
 * formatted as `(555) 234-5678` on its own line (none when the Customer has no phone, and no Address in its place),
 * and ›. The phone is the one that matched the search, else the first (3.2-T2a, 4.5), so 3.2-T2c adds what the row
 * needs for it (for example the matched phone as an input).
 */
@Component({
  selector: 'app-choose-customer-row',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseCustomerRow {
  readonly customer = input.required<CustomerListItemResponse>();
}
