/*
 * For the Invoice specs: the stand-in for the shell, with the real screen header, the header finders, and the
 * Customer's Invoice page data (Design Note 5.9-T2). The document fixtures are in `shared/documents/documents.testing.ts`.
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppHistoryService } from '../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../layout/provider-shell/screen-header/screen-header.service';
import { DocumentDraftService } from '../../shared/documents/document-draft.service';
import { APP_HISTORY } from '../../shared/history/app-history';
import { SCREEN_HEADER } from '../../shared/screen-header/screen-header';
import { ToastService } from '../../shared/ui/toast/toast.service';
import {
  CatalogItemType,
  PaymentMethod,
  PublicInvoiceResponse,
} from '../../api/generated/api-client';

export {
  headerBack,
  headerTitle,
} from '../../layout/provider-shell/screen-header/screen-header.testing';

/** Stands in for `ProviderShell`: the real header over the routed screen, and what the shell provides for it. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    { provide: SCREEN_HEADER, useExisting: ScreenHeaderService },
    DocumentDraftService,
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicesHost {}

/** The token of the Customer's Invoice link in the Customer page specs (5.9-T2). */
export const INVOICE_TOKEN = 'h3Rb8Wq1ZxK6mTe2Lp9VcA';

/** The Job title of the Customer's Invoice page data, as the layouts `layouts/customer-invoice/`. */
export const INVOICE_JOB_TITLE = 'Replace the kitchen faucet';

/**
 * I-0001 as `GET /api/public/invoices/{token}` answers it (5.9-T1), as the layouts `layouts/customer-invoice/`: one
 * company phone, no logo, "Supply line, braided" at $6.00 × 2, the totals at 8.25% ($187.43) and version 3, Pending
 * (no answer yet), unless `more` says otherwise.
 */
export function publicInvoice(more: Partial<PublicInvoiceResponse> = {}): PublicInvoiceResponse {
  return {
    number: 'I-0001',
    jobTitle: INVOICE_JOB_TITLE,
    createdOn: '2026-11-20',
    company: {
      logoUrl: undefined,
      businessName: 'Brightline Plumbing',
      phones: ['5550142290'],
      address: '77 Birch Road, Springfield, IL 62704',
    },
    customer: {
      name: 'Oak Street Apartments',
      address: '418 Cedar Lane, Springfield, IL 62704',
      phone: '5550134472',
    },
    items: [
      {
        name: 'Faucet replacement labor',
        unitPrice: 90,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 1,
      },
      {
        name: 'Kitchen faucet, chrome',
        unitPrice: 78,
        type: CatalogItemType.Material,
        taxable: true,
        quantity: 1,
      },
      {
        name: 'Supply line, braided',
        unitPrice: 6,
        type: CatalogItemType.Material,
        taxable: true,
        quantity: 2,
      },
    ],
    subtotal: 180,
    taxName: 'Sales tax',
    taxRate: 8.25,
    tax: 7.43,
    total: 187.43,
    version: 3,
    paidOn: undefined,
    paymentMethod: undefined,
    rejectedOn: undefined,
    customerComment: undefined,
    ...more,
  };
}

/** The Customer's view of a Paid Invoice (BUG-058): `publicInvoice` paid on `paidOn`, online or in cash. */
export function paidPublicInvoice(
  paidOn: string,
  paymentMethod: PaymentMethod | undefined,
  more: Partial<PublicInvoiceResponse> = {},
): PublicInvoiceResponse {
  return publicInvoice({ ...more, paidOn, paymentMethod });
}
