import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { SIGN_IN_ROUTE } from './auth/auth.service';
import { PROVIDER_ROUTES, firstTabUrl } from './layout/provider-shell/provider-routes';

export const routes: Routes = [
  // Without the guard: pages for signed-out users (P-01 sign-in, sign-up).
  {
    path: SIGN_IN_ROUTE,
    loadComponent: () => import('./sign-in/sign-in-page').then((m) => m.SignInPage),
  },
  {
    path: 'sign-up',
    loadChildren: () =>
      import('./features/auth/sign-up/sign-up.routes').then((m) => m.SIGN_UP_ROUTES),
  },
  // Public, no guard: the link in the confirmation email can be opened without a session (1.2-T3).
  {
    path: 'verify-email',
    loadChildren: () =>
      import('./features/auth/verify-email/verify-email.routes').then((m) => m.VERIFY_EMAIL_ROUTES),
  },
  // Behind the guard: every page that needs a signed-in Provider.
  {
    path: '',
    canMatch: [authGuard],
    loadComponent: () =>
      import('./layout/provider-shell/provider-shell').then((m) => m.ProviderShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => firstTabUrl(PROVIDER_ROUTES) },
      ...PROVIDER_ROUTES,
    ],
  },
  { path: '**', redirectTo: '' },
];
