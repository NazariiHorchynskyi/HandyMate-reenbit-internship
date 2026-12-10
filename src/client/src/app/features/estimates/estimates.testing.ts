/*
 * For the Estimate specs: the document fixtures of `shared/documents/documents.testing.ts` (so the specs that import
 * them from here don't change), the stand-in for the shell, and the Customer's page data (Design Note 4.7-T2).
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
import { CatalogItemType, PublicEstimateResponse } from '../../api/generated/api-client';
import { JOB_TITLE } from '../../shared/documents/documents.testing';

export * from '../../shared/documents/documents.testing';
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
export class EstimatesHost {}

/** The token of the Customer's link in the Customer page specs (4.7-T2). */
export const TOKEN = 'q7Lm2Xv9TzR4kWb8Nc1PdA';

/**
 * E-0001 as `GET /api/public/estimates/{token}` answers it (4.7-T1), as the layouts `layouts/customer-estimate/`:
 * two company phones, no logo, "Mulch, per cubic yard" at $45.00 × 2, the totals at 8.25% and version 3, with no
 * answer yet, unless `more` says otherwise.
 */
export function publicEstimate(more: Partial<PublicEstimateResponse> = {}): PublicEstimateResponse {
  return {
    number: 'E-0001',
    jobTitle: JOB_TITLE,
    createdOn: '2026-12-01',
    company: {
      logoUrl: undefined,
      businessName: 'Green Lawn Care',
      phones: ['5550142290', '5550147731'],
      address: '77 Birch Road, Springfield, IL 62704',
    },
    customer: {
      name: 'Maple Grove Townhomes',
      address: '418 Cedar Lane, Springfield, IL 62704',
      phone: '5550134472',
    },
    items: [
      {
        name: 'Lawn mowing and edging',
        unitPrice: 65,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 1,
      },
      {
        name: 'Hedge trimming',
        unitPrice: 120,
        type: CatalogItemType.Service,
        taxable: false,
        quantity: 1,
      },
      {
        name: 'Mulch, per cubic yard',
        unitPrice: 45,
        type: CatalogItemType.Material,
        taxable: true,
        quantity: 2,
      },
    ],
    subtotal: 275,
    taxName: 'Sales tax',
    taxRate: 8.25,
    tax: 7.43,
    total: 282.43,
    version: 3,
    approvedOn: undefined,
    notApprovedOn: undefined,
    customerComment: undefined,
    ...more,
  };
}
