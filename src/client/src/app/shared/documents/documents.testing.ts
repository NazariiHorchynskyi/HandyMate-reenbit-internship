/*
 * For the document specs (Design Note 4.1-T2 tests): made-up data as in the layouts (`layouts/estimate-form/`) and
 * finders by role, accessible name and visible text. The stand-in for the shell, with the real screen header, is in the
 * features' testing files (`features/estimates/estimates.testing.ts`, `features/invoices/invoices.testing.ts`):
 * `shared/` never imports the shell.
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  CatalogItemType,
  LineItemRequest,
  EstimateResponse,
  EstimateStatus,
  InvoiceResponse,
  InvoiceStatus,
  JobResponse,
  JobStatus,
  MeResponse,
  ProviderProfileResponse,
} from '../../api/generated/api-client';
import { CatalogItem } from '../items/catalog-item';
import { accessibleName, text } from '../testing/dom.testing';
import { DocumentLineItem } from './document-views';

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
    expenses: [],
    expensesTotal: 0,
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
export const ITEMS: readonly LineItemRequest[] = [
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
export const LINE_ITEMS: readonly DocumentLineItem[] = ITEMS.map(
  (item, index) => ({ ...item, id: `row-${index}` }) as unknown as DocumentLineItem,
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
    hasInvoice: false,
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

/** The saved Invoice I-0001 with `ITEMS` and the stored totals at 8.25%, as `POST /api/jobs/{jobId}/invoices` answers it (5.2-T1). */
export function savedInvoice(id = 'i-1'): InvoiceResponse {
  return {
    id,
    jobId: JOB_ID,
    number: 'I-0001',
    status: InvoiceStatus.Pending,
    createdOn: '2026-12-10',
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
    paidOn: undefined,
    paymentMethod: undefined,
    rejectedOn: undefined,
    customerComment: undefined,
    items: ITEMS.map(
      (item, index) =>
        ({ ...item, id: `ii-${index}` }) as unknown as InvoiceResponse['items'][number],
    ),
    company: {
      logoUrl: undefined,
      businessName: 'Green Lawn Care',
      phones: ['5550142290', '5550147731'],
      address: '77 Birch Road, Springfield, IL 62704',
    },
  };
}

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

/** A control is inactive: `disabled`, or `aria-disabled="true"`. */
export function isInactive(control: HTMLElement): boolean {
  return (
    (control as HTMLButtonElement).disabled || control.getAttribute('aria-disabled') === 'true'
  );
}

/** The grey line a form shows in place of the Document header until the Company profile is saved (BUG-065). */
export const NO_COMPANY_HINT =
  'Your business name and logo appear after you add them in Company profile.';

/** The company block of a Provider who tapped Skip for now: no name, no logo, no phones, no address (BUG-065). */
export const NO_COMPANY = {
  logoUrl: undefined,
  businessName: undefined,
  phones: [] as string[],
  address: undefined,
};

/**
 * The first part of the Document sheet under `scope`: the company block, the hint or the number line (BUG-065). The
 * empty monogram and the divider have no text, so a spec looks at what comes first.
 */
export function sheetStart(scope: ParentNode): HTMLElement | null {
  return (scope.querySelector('app-document-sheet article')?.firstElementChild ??
    null) as HTMLElement | null;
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
