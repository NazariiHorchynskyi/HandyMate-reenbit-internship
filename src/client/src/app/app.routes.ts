import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'sign-up',
    loadChildren: () =>
      import('./features/auth/sign-up/sign-up.routes').then((m) => m.SIGN_UP_ROUTES),
  },
];
