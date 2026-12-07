import { Routes } from '@angular/router';

/**
 * The Estimate screens of one Job, lazy-loaded at `/jobs/:jobId/estimates` (Design Note 4.1-T2 build, decision 1):
 * the new Estimate form at `new`, a full screen with no tab bar (`data.fullScreen`, read by the shell), and the
 * read-only Estimate at `:id`, with the tab bar, and the edit form of a Draft at
 * `:id/edit` (4.4-T2), full screen too.
 */
export const ESTIMATES_ROUTES: Routes = [
  {
    path: 'new',
    title: 'New estimate',
    data: { fullScreen: true },
    loadComponent: () =>
      import('./estimate-form-page/estimate-form-page').then((m) => m.EstimateFormPage),
  },
  {
    path: ':id/edit',
    title: 'Edit estimate',
    data: { fullScreen: true },
    loadComponent: () =>
      import('./estimate-form-page/estimate-form-page').then((m) => m.EstimateFormPage),
  },
  {
    path: ':id',
    title: 'Estimate',
    loadComponent: () => import('./estimate-page/estimate-page').then((m) => m.EstimatePage),
  },
];
