import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { JobCustomerResponse } from '../../../api/generated/api-client';

/**
 * The Customer part of the Job screen: the Customer's name, first phone (a `tel:` link), email and the Job's own
 * address. Only the phone is a link.
 *
 * Stub for 3.4-T1b; 3.4-T1c builds it.
 */
@Component({
  selector: 'app-job-customer-part',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobCustomerPart {
  readonly customer = input.required<JobCustomerResponse>();
  /** The Job's own address, not the Customer's; none when the Job has none. */
  readonly address = input<string | undefined>();
}
