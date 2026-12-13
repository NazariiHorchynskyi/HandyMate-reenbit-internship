import { Routes } from '@angular/router';

/**
 * The Customer's pages of an Invoice link, lazy-loaded at `/i/:token` (Design Note 5.9-T2, decisions 1 and 2): public,
 * with no guard and outside the Provider's shell, so no header and no tab bar. `:token` is the public layout, which holds
 * the Invoice for both pages: the Invoice page (`''`) and the Payment page (`pay`). Each page sets its own tab title.
 */
export const CUSTOMER_INVOICE_ROUTES: Routes = [
  {
    path: ':token',
    loadComponent: () =>
      import('./customer-invoice-layout/customer-invoice-layout').then(
        (m) => m.CustomerInvoiceLayout,
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./customer-invoice-page/customer-invoice-page').then(
            (m) => m.CustomerInvoicePage,
          ),
      },
      {
        path: 'pay',
        loadComponent: () => import('./payment-page/payment-page').then((m) => m.PaymentPage),
      },
    ],
  },
];
