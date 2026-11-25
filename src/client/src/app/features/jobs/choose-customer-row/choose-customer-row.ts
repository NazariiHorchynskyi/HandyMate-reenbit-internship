import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CustomerListItemResponse } from '../../../api/generated/api-client';

/**
 * Stub for 3.2-T2b; 3.2-T2c builds it. One row of Choose customer, one tap target: the name, the email and the phone
 * formatted as `(555) 234-5678` on its own line (none when the Customer has no phone), and ›.
 */
@Component({
  selector: 'app-choose-customer-row',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseCustomerRow {
  readonly customer = input.required<CustomerListItemResponse>();
}
