import { Routes } from '@angular/router';
import { MorePage } from './more-page/more-page';

export const MORE_ROUTES: Routes = [
  { path: '', title: 'More', component: MorePage },
  // P-21 Company profile: its own feature, below the More tab so the tab stays active and Back returns to More.
  {
    path: 'company-profile',
    title: 'Company profile',
    loadChildren: () =>
      import('../company-profile/company-profile.routes').then((m) => m.COMPANY_PROFILE_ROUTES),
  },
  // P-26 Account: its own feature, below the More tab so the tab stays active and Back returns to More.
  {
    path: 'account',
    title: 'Account',
    loadChildren: () => import('../account/account.routes').then((m) => m.ACCOUNT_ROUTES),
  },
];
