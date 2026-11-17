import { Routes } from '@angular/router';
import { CustomerPage } from './customer-page/customer-page';
import { CustomersPage } from './customers-page/customers-page';

/**
 * The Customers tab, lazy-loaded at `/customers`: until the list and search (Story 2.2) the page has only
 * **New customer**. The title "Customers" is in the shell's screen header.
 *
 * `/customers/:id` is a temporary card (name and **Edit**) until 2.1-T4 builds the real one.
 */
export const CUSTOMERS_ROUTES: Routes = [
  { path: '', title: 'Customers', component: CustomersPage },
  { path: ':id', title: 'Customer', component: CustomerPage },
];
