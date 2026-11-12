import { Routes } from '@angular/router';
import { MorePage } from './more-page/more-page';

export const MORE_ROUTES: Routes = [
  { path: '', title: 'More', component: MorePage },
  // P-26 Account: its own feature, below the More tab so the tab stays active and Back returns to More.
  {
    path: 'account',
    title: 'Account',
    loadChildren: () => import('../account/account.routes').then((m) => m.ACCOUNT_ROUTES),
  },
];
