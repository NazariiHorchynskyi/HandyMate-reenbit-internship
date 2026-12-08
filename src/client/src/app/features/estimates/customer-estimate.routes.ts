import { Routes } from '@angular/router';

/**
 * The Customer's page of an Estimate link, lazy-loaded at `/e/:token` (Design Note 4.7-T2, decision 1): public, with no
 * guard and outside the Provider's shell, so no header and no tab bar.
 */
export const CUSTOMER_ESTIMATE_ROUTES: Routes = [
  {
    path: ':token',
    title: 'Estimate',
    loadComponent: () =>
      import('./customer-estimate-page/customer-estimate-page').then((m) => m.CustomerEstimatePage),
  },
];
