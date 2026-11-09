import { Routes } from '@angular/router';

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
];
