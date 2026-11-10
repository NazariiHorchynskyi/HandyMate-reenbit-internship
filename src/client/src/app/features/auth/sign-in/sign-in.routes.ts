import { Routes } from '@angular/router';
import { SignInPage } from './sign-in-page/sign-in-page';

/** P-01 sign-in, lazy-loaded at `/sign-in`: one form with email and password. */
export const SIGN_IN_ROUTES: Routes = [{ path: '', title: 'Sign in', component: SignInPage }];
