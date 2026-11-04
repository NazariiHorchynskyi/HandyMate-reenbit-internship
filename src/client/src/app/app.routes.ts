import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { SIGN_IN_ROUTE } from './auth/auth.service';

export const routes: Routes = [
  // Without the guard: pages for signed-out users (P-01 now, sign-up from 1.2-T5 later).
  {
    path: SIGN_IN_ROUTE,
    loadComponent: () => import('./sign-in/sign-in-page').then((m) => m.SignInPage),
  },
  // Behind the guard: every page that needs a signed-in Provider.
  {
    path: '',
    canMatch: [authGuard],
    loadComponent: () => import('./home/home-page').then((m) => m.HomePage),
  },
  { path: '**', redirectTo: '' },
];
