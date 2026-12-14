import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Banner } from '../../../ui/banner/banner';
import { CustomerDocumentKind } from '../customer-end-card/customer-end-card';

/**
 * "This estimate was just updated." (or "This invoice…") in bold, "Refresh the page to see the latest version." under
 * it and **Refresh** (Design Note 4.7-T2; shared in 5.9-T2; layouts `customer_*_updated`): the info banner on top of a
 * Customer's page once a newer version exists. **Refresh** is busy while the page reads the document again.
 */
@Component({
  selector: 'app-customer-updated-banner',
  imports: [Banner],
  template: `
    <app-banner
      class="notice"
      variant="info"
      actionLabel="Refresh"
      [busy]="busy()"
      (action)="refresh.emit()"
    >
      <strong class="notice-title">This {{ documentKind() }} was just updated.</strong>
      Refresh the page to see the latest version.
    </app-banner>
  `,
  styleUrl: './customer-updated-banner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerUpdatedBanner {
  readonly documentKind = input.required<CustomerDocumentKind>();
  /** The page is reading the document again: **Refresh** shows the spinner and sends nothing. */
  readonly busy = input(false);
  /** **Refresh** was tapped. */
  readonly refresh = output<void>();
}
