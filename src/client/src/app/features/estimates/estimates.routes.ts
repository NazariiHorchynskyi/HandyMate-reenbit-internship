import { Routes } from '@angular/router';

/**
 * The Estimate screens of one Job, lazy-loaded at `/jobs/:jobId/estimates` (Design Note 4.1-T2 tests): the new
 * Estimate form at `new`, a full screen with no tab bar, and the read-only Estimate at `:id`.
 *
 * A stub until the build (4.1-T2, step 3): the two paths load their stub pages, with no title and no `fullScreen`;
 * `provider-routes.ts` does not plug it in yet, the specs mount it themselves.
 */
export const ESTIMATES_ROUTES: Routes = [
  {
    path: 'new',
    loadComponent: () =>
      import('./estimate-form-page/estimate-form-page').then((m) => m.EstimateFormPage),
  },
  {
    path: ':id',
    loadComponent: () => import('./estimate-page/estimate-page').then((m) => m.EstimatePage),
  },
];
