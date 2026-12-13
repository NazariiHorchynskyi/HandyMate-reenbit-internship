import { Routes } from '@angular/router';

/** Stub until the build of 5.9-T2. */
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
