import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';

/** `:token`, but never an empty one (`/i/` parses as one empty segment): that is the missing link's page. */
export function invoiceTokenMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  const [token] = segments;
  return token?.path ? { consumed: [token], posParams: { token } } : null;
}

/**
 * The Customer's pages of an Invoice link, lazy-loaded at `/i/:token` (Design Note 5.9-T2, decisions 1 and 2): public,
 * with no guard and outside the Provider's shell, so no header and no tab bar. `:token` is the public layout, which holds
 * the Invoice for both pages: the Invoice page (`''`) and the Payment page (`pay`); any other path under it opens the
 * Invoice. Each page sets its own tab title. `/i` or `/i/` with no token says "This link has expired.", never the
 * sign-in screen.
 */
export const CUSTOMER_INVOICE_ROUTES: Routes = [
  {
    matcher: invoiceTokenMatcher,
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
      { path: '**', redirectTo: '' },
    ],
  },
  {
    path: '**',
    title: 'Invoice',
    loadComponent: () =>
      import('./customer-link-missing-page/customer-link-missing-page').then(
        (m) => m.CustomerLinkMissingPage,
      ),
  },
];
