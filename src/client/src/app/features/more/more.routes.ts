import { Routes } from '@angular/router';
import { MorePage } from './more-page/more-page';

export const MORE_ROUTES: Routes = [
  { path: '', title: 'More', component: MorePage },
  // P-23 Tax and time zone (Story 1.8): below the More tab, like Account.
  {
    path: 'tax-and-time-zone',
    title: 'Tax and time zone',
    loadChildren: () =>
      import('../tax-and-time-zone/tax-and-time-zone.routes').then(
        (m) => m.TAX_AND_TIME_ZONE_ROUTES,
      ),
  },
  // P-26 Account: its own feature, below the More tab so the tab stays active and Back returns to More.
  {
    path: 'account',
    title: 'Account',
    loadChildren: () => import('../account/account.routes').then((m) => m.ACCOUNT_ROUTES),
  },
];
