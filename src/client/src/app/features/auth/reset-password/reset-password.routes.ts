import { Routes } from '@angular/router';
import { ResetPasswordPage } from './reset-password-page/reset-password-page';

/**
 * P-01 reset password, lazy-loaded at `/reset-password`. Public and unguarded: the link in the reset email must work
 * with a stale refresh token in storage, and for a signed-in user (Story 1.4).
 */
export const RESET_PASSWORD_ROUTES: Routes = [
  { path: '', title: 'Reset password', component: ResetPasswordPage },
];
