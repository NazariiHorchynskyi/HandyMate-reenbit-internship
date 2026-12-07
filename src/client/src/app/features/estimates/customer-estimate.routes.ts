import { Routes } from '@angular/router';

/** A stub until the build of 4.7-T2: the failing tests compile against it. */
export const CUSTOMER_ESTIMATE_ROUTES: Routes = [
  {
    path: ':token',
    loadComponent: () =>
      import('./customer-estimate-page/customer-estimate-page').then((m) => m.CustomerEstimatePage),
  },
];
