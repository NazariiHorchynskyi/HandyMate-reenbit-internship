import { Routes } from '@angular/router';
import { VerifyEmailPage } from './verify-email-page/verify-email-page';

/**
 * P-01 "Verify email", lazy-loaded at `/verify-email`: the page the link in the confirmation email opens
 * (`{Client:BaseUrl}/verify-email?userId=…&token=…`). The path is `VerifyEmailPath` on the server.
 * Public: no guard, because the link may be opened without a session, on another device.
 */
export const VERIFY_EMAIL_ROUTES: Routes = [
  { path: '', title: 'Confirm your email', component: VerifyEmailPage },
];
