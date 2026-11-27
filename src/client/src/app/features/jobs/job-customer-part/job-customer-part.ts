import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JobCustomerResponse } from '../../../api/generated/api-client';
import { formatPhone } from '../../../shared/formatting/phone';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * The Customer part of the Job screen (Design Note 3.4-T1c, layouts/job/): the Customer's name in bold, the first
 * phone as a `tel:+1…` link, the email and the Job's own address. Only the phone is a link; a missing phone or
 * address leaves no line.
 */
@Component({
  selector: 'app-job-customer-part',
  imports: [Icon],
  templateUrl: './job-customer-part.html',
  styleUrl: './job-customer-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobCustomerPart {
  readonly customer = input.required<JobCustomerResponse>();
  /** The Job's own address, not the Customer's; none when the Job has none. */
  readonly address = input<string | undefined>();

  protected readonly phone = computed(() => {
    const phone = this.customer().phone;
    return phone ? { text: formatPhone(phone), href: `tel:+1${phone}` } : null;
  });
}
