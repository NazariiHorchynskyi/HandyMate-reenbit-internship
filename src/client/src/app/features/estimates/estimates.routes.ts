import { Routes } from '@angular/router';
import { REVISE_DATA_KEY } from '../../shared/documents/document-views';

/**
 * The Estimate screens of one Job, lazy-loaded at `/jobs/:jobId/estimates` (Design Note 4.1-T2 build, decision 1):
 * the new Estimate form at `new`, a full screen with no tab bar (`data.fullScreen`, read by the shell), and the
 * read-only Estimate at `:id`, with the tab bar, and the edit form of a Draft at
 * `:id/edit` (4.4-T2), full screen too, and the revise form of a Rejected one at `:id/revise` (4.11-T2), the same page
 * in its third mode.
 */
export const ESTIMATES_ROUTES: Routes = [
  {
    path: 'new',
    title: 'New estimate',
    data: { fullScreen: true },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  {
    path: ':id/edit',
    title: 'Edit estimate',
    data: { fullScreen: true },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  {
    path: ':id/revise',
    title: 'Revise estimate',
    data: { fullScreen: true, [REVISE_DATA_KEY]: true },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  {
    path: ':id',
    title: 'Estimate',
    loadComponent: () => import('./estimate-page/estimate-page').then((m) => m.EstimatePage),
  },
];
