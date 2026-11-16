import { Routes } from '@angular/router';
import { CustomersPage } from './customers-page/customers-page';

/**
 * The Customers tab, lazy-loaded at `/customers`: until the list and search (Story 2.2) the page has only
 * **New customer**. The title "Customers" is in the shell's screen header.
 */
export const CUSTOMERS_ROUTES: Routes = [
  { path: '', title: 'Customers', component: CustomersPage },
];
