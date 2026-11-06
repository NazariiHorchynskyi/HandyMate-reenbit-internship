import { Routes } from '@angular/router';
import { SignUpPage } from './sign-up-page/sign-up-page';

/** P-01 sign-up, lazy-loaded at `/sign-up`: one form with email and password. */
export const SIGN_UP_ROUTES: Routes = [{ path: '', title: 'Sign up', component: SignUpPage }];
