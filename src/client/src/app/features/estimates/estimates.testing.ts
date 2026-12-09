/*
 * For the Estimate specs: the document fixtures of `shared/documents/documents.testing.ts` (so the specs that import
 * them from here don't change), and the Customer's page data (Design Note 4.7-T2).
 */

import { CatalogItemType, PublicEstimateResponse } from '../../api/generated/api-client';
import { JOB_TITLE } from '../../shared/documents/documents.testing';

export * from '../../shared/documents/documents.testing';
export { DocumentsHost as EstimatesHost } from '../../shared/documents/documents.testing';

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
