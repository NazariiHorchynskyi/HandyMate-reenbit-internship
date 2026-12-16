import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CustomerEndCard } from '../../../shared/documents/customer-link/customer-end-card/customer-end-card';
import { customerPageHead } from '../../../shared/documents/customer-link/customer-page-head';

/**
 * `/i` with no token (a link cut short): only "This link has expired.", public, with no sign-in (Design Note 5.9-T2).
 */
@Component({
  selector: 'app-customer-link-missing-page',
  imports: [CustomerEndCard],
  template: '<app-customer-end-card kind="expired" documentKind="invoice" />',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      min-height: 100dvh;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerLinkMissingPage {
  constructor() {
    customerPageHead();
  }
}
