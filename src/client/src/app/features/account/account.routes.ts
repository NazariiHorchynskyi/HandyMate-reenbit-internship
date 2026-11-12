import { Routes } from '@angular/router';
import { AccountPage } from './account-page/account-page';

/** P-26 Account, opened from More at `/more/account`; its `title` is set on the `account` route in `more.routes.ts`. */
export const ACCOUNT_ROUTES: Routes = [{ path: '', component: AccountPage }];
