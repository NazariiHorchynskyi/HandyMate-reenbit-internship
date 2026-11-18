import { Routes } from '@angular/router';
import { CustomerPage } from './customer-page/customer-page';
import { CustomersPage } from './customers-page/customers-page';

/**
 * The Customers tab, lazy-loaded at `/customers`. The page is temporary, for testing: it has only **New customer**
 * until the list (2.2-T3). `/customers/:id` is the Customer card (2.1-T4); the way to it from a list row comes with
 * 2.2-T3.
 */
export const CUSTOMERS_ROUTES: Routes = [
  { path: '', title: 'Customers', component: CustomersPage },
  { path: ':id', title: 'Customer', component: CustomerPage },
];
