import { Routes } from '@angular/router';
import { PROVIDER_ROUTES, firstTabUrl } from './layout/provider-shell/provider-routes';

export const routes: Routes = [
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
  // Signed-in screens. The `authGuard` of 1.3-T2 goes on this route.
  {
    path: '',
    loadComponent: () =>
      import('./layout/provider-shell/provider-shell').then((m) => m.ProviderShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => firstTabUrl(PROVIDER_ROUTES) },
      ...PROVIDER_ROUTES,
    ],
  },
];
