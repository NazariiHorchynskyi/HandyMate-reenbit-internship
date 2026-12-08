import { Routes } from '@angular/router';

/**
 * The Invoice screens of one Job, lazy-loaded at `/jobs/:jobId/invoices` (Design Note 5.1-T2, decision 3): the
 * Invoice at `:id`, a stub until Story 5.3.
 */
export const INVOICES_ROUTES: Routes = [
  {
    path: ':id',
    title: 'Invoice',
    loadComponent: () => import('./invoice-page/invoice-page').then((m) => m.InvoicePage),
  },
];
