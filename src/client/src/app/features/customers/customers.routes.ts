import { Routes } from '@angular/router';
import { CustomerPage } from './customer-page/customer-page';
import { CustomersPage } from './customers-page/customers-page';

/**
 * The Customers tab, lazy-loaded at `/customers`: the list with its search and **New customer** (2.3-T4). A list row
 * opens `/customers/:id`, the Customer card (2.1-T4).
 */
export const CUSTOMERS_ROUTES: Routes = [
  { path: '', title: 'Customers', component: CustomersPage },
  { path: ':id', title: 'Customer', component: CustomerPage },
];
