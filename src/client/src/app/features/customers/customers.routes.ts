import { Routes } from '@angular/router';
import { CustomerPage } from './customer-page/customer-page';
import { CustomersPage } from './customers-page/customers-page';

/**
 * The Customers tab, lazy-loaded at `/customers`. Both routes are temporary, for testing: the page has only
 * **New customer** until the list (2.2-T3), and `/customers/:id` is a card with the name and **Edit** until the
 * real card (2.1-T4) and the way to it from the list (2.2-T3).
 */
export const CUSTOMERS_ROUTES: Routes = [
  { path: '', title: 'Customers', component: CustomersPage },
  { path: ':id', title: 'Customer', component: CustomerPage },
];
