import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { EmailStep } from './email-step/email-step';
import { PasswordStep } from './password-step/password-step';
import { SIGN_IN_PATH, SIGN_UP_PATH, SignUpFlow } from './sign-up-flow';
import { SignUpShell, SignUpStepData } from './sign-up-shell/sign-up-shell';

/**
 * Step 2 needs the email from step 1. It is only in memory, so opening or reloading `/sign-up/password`
 * goes back to `/sign-up`.
 */
export const signUpEmailGuard: CanActivateFn = () =>
  inject(SignUpFlow).hasEmail() || inject(Router).parseUrl(SIGN_UP_PATH);

/** P-01 sign-up, lazy-loaded at `/sign-up`: `/sign-up` is the email step, `/sign-up/password` the password step. */
export const SIGN_UP_ROUTES: Routes = [
  {
    path: '',
    component: SignUpShell,
    // One SignUpFlow for both steps, so Back keeps the email.
    providers: [SignUpFlow],
    children: [
      {
        path: '',
        title: 'Sign up',
        component: EmailStep,
        data: { step: 1, back: SIGN_IN_PATH } satisfies SignUpStepData,
      },
      {
        path: 'password',
        title: 'Create a password',
        component: PasswordStep,
        canActivate: [signUpEmailGuard],
        data: { step: 2, back: SIGN_UP_PATH } satisfies SignUpStepData,
      },
    ],
  },
];
