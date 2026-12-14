/*
 * For the Invoices tab specs (Design Note 5.5-T2, section 4.6): the three made-up Invoices of the layouts
 * (`layouts/invoices-list/invoices_tab_360`), as `GET /api/invoices` returns them, newest first. "Today" is `TODAY` of
 * estimates-and-invoices.testing.ts (Mon, Nov 30, 2026).
 */

import { InvoiceListItemResponse, InvoiceStatus } from '../../api/generated/api-client';
import { TODAY } from './estimates-and-invoices.testing';

/** An Invoice row; `more` overrides any field. */
export function invoiceRow(more: Partial<InvoiceListItemResponse> = {}): InvoiceListItemResponse {
  return {
    id: 'i-3',
    number: 'I-0003',
    status: InvoiceStatus.Pending,
    createdOn: TODAY,
    total: 214.49,
    jobId: 'job-3',
    jobTitle: 'Kitchen faucet replacement and new shut-off valves under both sinks',
    customerName: 'Dana Pryor',
    address: '14 Oak St, Austin, TX 78701',
    ...more,
  };
}

/** The three Invoices of the layouts: one today, one yesterday, one on Wed, Nov 25. */
export const INVOICE_ROWS: readonly InvoiceListItemResponse[] = [
  invoiceRow(),
  invoiceRow({
    id: 'i-2',
    number: 'I-0002',
    status: InvoiceStatus.Paid,
    createdOn: '2026-11-29',
    total: 150,
    jobId: 'job-2',
    jobTitle: 'AC tune-up',
    customerName: 'Marcus Bell',
    address: undefined,
  }),
  invoiceRow({
    id: 'i-1',
    number: 'I-0001',
    status: InvoiceStatus.Canceled,
    createdOn: '2026-11-25',
    total: 320,
    jobId: 'job-1',
    jobTitle: 'Duct cleaning',
    customerName: 'Rosa Peña',
    address: '51 Pine Ct, Austin, TX 78702',
  }),
];
