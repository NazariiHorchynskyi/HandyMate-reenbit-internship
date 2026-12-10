import { Routes } from '@angular/router';

/** Estimates & Invoices (Story 4.13), lazy-loaded below More at `/more/estimates-and-invoices`. */
export const ESTIMATES_AND_INVOICES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./estimates-and-invoices-page/estimates-and-invoices-page').then(
        (m) => m.EstimatesAndInvoicesPage,
      ),
  },
];
