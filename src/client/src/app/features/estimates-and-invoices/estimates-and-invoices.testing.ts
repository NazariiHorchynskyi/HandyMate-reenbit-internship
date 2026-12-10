/*
 * For the Estimates tab specs (Design Note 4.13-T2, section 4.2): the six made-up Estimates of the layouts
 * (`layouts/estimates-list/estimates_tab_360`), as `GET /api/estimates` returns them, newest first, and "today".
 */

import { EstimateListItemResponse, EstimateStatus } from '../../api/generated/api-client';

/** The Provider's date in the tests: Mon, Nov 30, 2026. */
export const TODAY = '2026-11-30';

/** An Estimate row; `more` overrides any field. */
export function estimateRow(
  more: Partial<EstimateListItemResponse> = {},
): EstimateListItemResponse {
  return {
    id: 'e-47',
    number: 'E-0047',
    status: EstimateStatus.Draft,
    createdOn: TODAY,
    total: 214.49,
    jobId: 'job-47',
    jobTitle: 'Kitchen faucet replacement and new shut-off valves under both sinks',
    customerName: 'Dana Pryor',
    address: '14 Oak St, Austin, TX 78701',
    ...more,
  };
}

/** The six Estimates of the layouts: two today, one yesterday, three on Wed, Nov 25. */
export const ROWS: readonly EstimateListItemResponse[] = [
  estimateRow(),
  estimateRow({
    id: 'e-46',
    number: 'E-0046',
    total: 150,
    jobId: 'job-46',
    jobTitle: 'AC tune-up',
    customerName: 'Marcus Bell',
    address: undefined,
  }),
  estimateRow({
    id: 'e-45',
    number: 'E-0045',
    status: EstimateStatus.NotApproved,
    createdOn: '2026-11-29',
    total: 480,
    jobId: 'job-45',
    jobTitle: 'Gutter cleaning and downspout repair',
    customerName: 'Hollis Grant',
    address: '908 Elm Dr, Austin, TX 78704',
  }),
  estimateRow({
    id: 'e-44',
    number: 'E-0044',
    status: EstimateStatus.Approved,
    createdOn: '2026-11-25',
    total: 320,
    jobId: 'job-44',
    jobTitle: 'Duct cleaning',
    customerName: 'Rosa Peña',
    address: '51 Pine Ct, Austin, TX 78702',
  }),
  estimateRow({
    id: 'e-43',
    number: 'E-0043',
    status: EstimateStatus.Canceled,
    createdOn: '2026-11-25',
    total: 95,
    jobId: 'job-43',
    jobTitle: 'Fence post repair',
    customerName: 'Owen Talbot',
    address: '3 Mill Rd, Pflugerville, TX 78660',
  }),
  estimateRow({
    id: 'e-42',
    number: 'E-0042',
    createdOn: '2026-11-25',
    total: 135,
    jobId: 'job-42',
    jobTitle: 'Water heater flush',
    customerName: 'Cedar Point Fitness',
    address: '1180 Cedar Point Lane, Round Rock, TX 78664',
  }),
];
