import { Routes } from '@angular/router';
import { kindData } from '../../shared/documents/document-views';

/**
 * The Invoice screens of one Job, lazy-loaded at `/jobs/:jobId/invoices` (Design Note 5.1-T2, decision 3): the new
 * Invoice form at `new` (Design Note 5.2-T2, decision 2), the shared document form in its Invoice mode, a full screen
 * with no tab bar (`data.fullScreen`, read by the shell); and the Invoice at `:id`, a stub until Story 5.3. `new`
 * comes first, so it is never read as an id.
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
    loadComponent: () =>
      import('./invoice-edit-page/invoice-edit-page').then((m) => m.InvoiceEditPage),
  },
  {
    path: ':id',
    title: 'Invoice',
    loadComponent: () => import('./invoice-page/invoice-page').then((m) => m.InvoicePage),
  },
];
