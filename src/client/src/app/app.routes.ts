import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { SIGN_IN_ROUTE } from './auth/auth.service';
import { guestGuard } from './auth/guest.guard';
import { PROVIDER_ROUTES, firstTabUrl, screensOf } from './layout/provider-shell/provider-routes';

export const routes: Routes = [
  {
    path: SIGN_IN_ROUTE,
    canMatch: [guestGuard],
    loadChildren: () =>
      import('./features/auth/sign-in/sign-in.routes').then((m) => m.SIGN_IN_ROUTES),
  },
  {
    path: 'sign-up',
    canMatch: [guestGuard],
    loadChildren: () =>
      import('./features/auth/sign-up/sign-up.routes').then((m) => m.SIGN_UP_ROUTES),
  },
  // Public, no guard: the link in the confirmation email can be opened without a session (1.2-T3).
  {
    path: 'verify-email',
    loadChildren: () =>
      import('./features/auth/verify-email/verify-email.routes').then((m) => m.VERIFY_EMAIL_ROUTES),
  },
  // P-02 onboarding: behind the guard but outside the shell, one screen with no navigation (Design Note 1.5-T2).
  {
    path: 'onboarding',
    canMatch: [authGuard],
    loadChildren: () =>
      import('./features/onboarding/onboarding.routes').then((m) => m.ONBOARDING_ROUTES),
  },
  // Public, no guard: the link in the reset email must work with a stale refresh token in storage (1.4-T2).
  {
    path: 'reset-password',
    loadChildren: () =>
      import('./features/auth/reset-password/reset-password.routes').then(
        (m) => m.RESET_PASSWORD_ROUTES,
      ),
  },
  // Public, no guard and outside the shell: the Customer's page of an Estimate link, opened with no account (4.7-T2).
  {
    path: 'e',
    loadChildren: () =>
      import('./features/estimates/customer-estimate.routes').then(
        (m) => m.CUSTOMER_ESTIMATE_ROUTES,
      ),
  },
  // Public, no guard and outside the shell: the Customer's pages of an Invoice link, the Invoice and its Payment page (5.9-T2).
  {
    path: 'i',
    loadChildren: () =>
      import('./features/invoices/customer-invoice.routes').then((m) => m.CUSTOMER_INVOICE_ROUTES),
  },
  // Behind the guard: every page that needs a signed-in Provider.
  {
    path: '',
    canMatch: [authGuard],
    loadComponent: () =>
      import('./layout/provider-shell/provider-shell').then((m) => m.ProviderShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => firstTabUrl(PROVIDER_ROUTES) },
      ...screensOf(PROVIDER_ROUTES),
    ],
  },
  { path: '**', redirectTo: '' },
];
