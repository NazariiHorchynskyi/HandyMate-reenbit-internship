/*
 * For the Estimate specs (Design Note 4.1-T2 tests): made-up data as in the layouts (`layouts/estimate-form/`), the
 * stand-in for the shell, and finders by role, accessible name and visible text.
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  CatalogItemType,
  CreateEstimateItemRequest,
  EstimateResponse,
  EstimateStatus,
  JobResponse,
  JobStatus,
  MeResponse,
  ProviderProfileResponse,
  PublicEstimateResponse,
} from '../../api/generated/api-client';
import { AppHistoryService } from '../../layout/provider-shell/app-history.service';
import { CatalogItem } from '../../shared/items/catalog-item';
import { ScreenHeader } from '../../layout/provider-shell/screen-header/screen-header';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { EstimateDraftService } from './estimate-draft.service';
import { accessibleName, text } from '../jobs/jobs.testing';
import { EstimateLineItem } from './estimate-views';

export { accessibleName, text };

export const JOB_ID = 'job-1';
export const JOB_TITLE = 'Spring cleanup, mulch beds and weekly mowing';

export const ME: MeResponse = {
  email: 'owner@greenlawn.example.com',
  emailVerified: true,
  providerId: 'p-1',
  timeZoneId: 'America/Chicago',
};

/** An Active Job with no Estimate, unless `more` says otherwise. */
export function estimateJob(more: Partial<JobResponse> = {}): JobResponse {
  return {
    id: JOB_ID,
    status: JobStatus.Active,
    createdOn: '2026-11-30',
    canceledOn: undefined,
    paidOn: undefined,
    estimate: undefined,
    invoice: undefined,
    customer: {
      id: 'c-maple',
      name: 'Maple Grove Townhomes',
      email: 'office@maplegrove.example.com',
      phone: '5550134472',
    },
    address: '418 Cedar Lane, Springfield, IL 62704',
    description: JOB_TITLE,
    visits: [
      {
        id: 'v-1',
        date: '2026-12-03',
        startTime: '08:00:00',
        endTime: '11:00:00',
        purpose: 'Spring cleanup and mulch beds',
        version: 0,
      },
    ],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    ...more,
  };
}

/**
 * The Company profile: no logo and "Sales tax" at 8.25% (the layouts of 4.3-T2), unless `more` says otherwise. `ITEMS`
 * has a Taxable item, so with the rate 0 Save would show "Set up tax rate" (Design Note 4.3-T2 tests, section 4.4).
 */
export function companyProfile(
  more: Partial<ProviderProfileResponse> = {},
): ProviderProfileResponse {
  return {
    id: ME.providerId,
    timeZoneId: 'America/Chicago',
    trialStartedAt: '2026-11-01T00:00:00Z',
    businessName: 'Green Lawn Care',
    phones: ['5550142290', '5550147731'],
    address: '77 Birch Road, Springfield, IL 62704',
    email: undefined,
    taxName: 'Sales tax',
    taxRate: 8.25,
    version: 3,
    readyToSend: true,
    logoUrl: undefined,
    ...more,
  };
}

/** Three Line items, $275.00 in all (as the layouts). */
export const ITEMS: readonly CreateEstimateItemRequest[] = [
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
    name: 'Mulch, 2 cubic yards',
    unitPrice: 90,
    type: CatalogItemType.Material,
    taxable: true,
    quantity: 1,
  },
];

/** `ITEMS` as rows of the form: each with a local id, as the sheet holds them. */
export const LINE_ITEMS: readonly EstimateLineItem[] = ITEMS.map(
  (item, index) => ({ ...item, id: `row-${index}` }) as unknown as EstimateLineItem,
);

/** The Provider's My Items for the picker: the three of `ITEMS` and a fourth, "Supply line". */
export const CATALOG_ITEMS: readonly CatalogItem[] = [
  ...ITEMS.map(
    (item, index) =>
      ({
        id: `c-${index}`,
        name: item.name,
        unitPrice: item.unitPrice,
        type: item.type,
        taxStatus: item.taxable ? 'Taxable' : 'NotTaxable',
        version: 0,
      }) as unknown as CatalogItem,
  ),
  {
    id: 'c-3',
    name: 'Supply line',
    unitPrice: 14,
    type: CatalogItemType.Material,
    taxStatus: 'Taxable',
    version: 0,
  } as unknown as CatalogItem,
];

/** The saved Draft E-0001 with `ITEMS` and the stored totals at 8.25%, as `POST` and `GET` answer it (4.3-T1). */
export function savedEstimate(id = 'e-1'): EstimateResponse {
  return {
    id,
    jobId: JOB_ID,
    number: 'E-0001',
    status: EstimateStatus.Draft,
    createdOn: '2026-12-01',
    customerName: 'Maple Grove Townhomes',
    customerPhone: '5550134472',
    address: '418 Cedar Lane, Springfield, IL 62704',
    jobDescription: JOB_TITLE,
    subtotal: 275,
    taxName: 'Sales tax',
    taxRate: 8.25,
    tax: 7.43,
    total: 282.43,
    version: 0,
    link: undefined,
    linkExpiresAt: undefined,
    approvedOn: undefined,
    notApprovedOn: undefined,
    customerComment: undefined,
    items: ITEMS.map(
      (item, index) =>
        ({ ...item, id: `i-${index}` }) as unknown as EstimateResponse['items'][number],
    ),
    company: {
      logoUrl: undefined,
      businessName: 'Green Lawn Care',
      phones: ['5550142290', '5550147731'],
      address: '77 Birch Road, Springfield, IL 62704',
    },
  };
}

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

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [AppHistoryService, EstimateDraftService, ToastService],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatesHost {}

@Component({
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OtherScreen {}

/**
 * A tax line in the text of a screen: "Tax" or "Sales tax" followed by its rate or amount ("Sales tax (8.25%)",
 * "Tax$0.00"), and not the Line items' "Taxable" or "Not taxable" (Design Note 4.3-T2 tests).
 */
export const TAX_LINE = /tax\s*[($]/i;

/** The links and buttons under `scope` whose accessible name is `name`. */
export function controlsNamed(scope: ParentNode, name: string): HTMLElement[] {
  return [...scope.querySelectorAll<HTMLElement>('a, button')].filter(
    (candidate) => accessibleName(candidate) === name,
  );
}

/** The worded back of the header, found by its visible word (the ‹ is an icon). */
export function headerBack(scope: ParentNode, word: string): HTMLElement | null {
  const header = scope.querySelector('app-screen-header');
  return (
    [...(header?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
      (candidate) => text(candidate) === word,
    ) ?? null
  );
}

export function headerTitle(scope: ParentNode): string | null {
  const title = scope.querySelector('app-screen-header h1');
  return title ? text(title) : null;
}

/** A control is inactive: `disabled`, or `aria-disabled="true"`. */
export function isInactive(control: HTMLElement): boolean {
  return (
    (control as HTMLButtonElement).disabled || control.getAttribute('aria-disabled') === 'true'
  );
}

/** The texts appear in this order in `whole` (each after the one before it). */
export function inOrder(whole: string, texts: readonly string[]): boolean {
  let from = 0;
  for (const part of texts) {
    const at = whole.indexOf(part, from);
    if (at < 0) {
      return false;
    }
    from = at + part.length;
  }
  return true;
}
