import { Routes } from '@angular/router';
import { ArchivedCustomersPage } from './archived-customers-page/archived-customers-page';
import { CustomerPage } from './customer-page/customer-page';
import { CustomersPage } from './customers-page/customers-page';

/**
 * The Customers tab, lazy-loaded at `/customers`: the list with its search and **New customer** (2.3-T4). A list row
 * opens `/customers/:id`, the Customer card (2.1-T4). **Archived (N)** opens `/customers/archived` (2.3-T3), which
 * comes before `:id` so it is never read as a Customer id.
 */
export const CUSTOMERS_ROUTES: Routes = [
  { path: '', title: 'Customers', component: CustomersPage },
  { path: 'archived', title: 'Archived customers', component: ArchivedCustomersPage },
  { path: ':id', title: 'Customer', component: CustomerPage },
];
