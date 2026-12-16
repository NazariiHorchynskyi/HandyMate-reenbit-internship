import { Routes } from '@angular/router';
import { REVISE_DATA_KEY, kindData } from '../../shared/documents/document-views';

/**
 * The Invoice screens of one Job, lazy-loaded at `/jobs/:jobId/invoices` (Design Note 5.1-T2, decision 3): the new
 * Invoice form at `new` (Design Note 5.2-T2, decision 2), the shared document form in its Invoice mode, a full screen
 * with no tab bar (`data.fullScreen`, read by the shell); the Edit invoice form at `:id/edit` (Design Note 5.7/5.8-T2),
 * the same form in its Edit invoice mode, also full screen; the Revise invoice form at `:id/revise` (5.11-T2), the same form in its
 * Revise invoice mode, full screen too; and the Invoice screen at `:id` (5.3-T2). `new` comes first, so it is never
 * read as an id.
 */
export const INVOICES_ROUTES: Routes = [
  {
    path: 'new',
    title: 'New invoice',
    data: { fullScreen: true, ...kindData('invoice') },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  {
    path: ':id/edit',
    title: 'Edit invoice',
    data: { fullScreen: true, ...kindData('invoice') },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  {
    path: ':id/revise',
    title: 'Revise invoice',
    data: { fullScreen: true, ...kindData('invoice'), [REVISE_DATA_KEY]: true },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  {
    path: ':id',
    title: 'Invoice',
    loadComponent: () => import('./invoice-page/invoice-page').then((m) => m.InvoicePage),
  },
];
