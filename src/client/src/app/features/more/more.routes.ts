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
  // Estimates & Invoices (Story 4.13): below the More tab, in the Work group.
  {
    path: 'estimates-and-invoices',
    title: 'Estimates & Invoices',
    loadChildren: () =>
      import('../estimates-and-invoices/estimates-and-invoices.routes').then(
        (m) => m.ESTIMATES_AND_INVOICES_ROUTES,
      ),
  },
  // My Items (Story 2.4): the price catalog, below the More tab so the tab stays active and Back returns to More.
  {
    path: 'my-items',
    title: 'My Items',
    loadChildren: () => import('../my-items/my-items.routes').then((m) => m.MY_ITEMS_ROUTES),
  },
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
