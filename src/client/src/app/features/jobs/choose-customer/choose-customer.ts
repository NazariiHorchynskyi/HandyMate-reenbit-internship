import { ChangeDetectionStrategy, Component, output } from '@angular/core';

/**
 * The Customer that Choose customer hands to the New Job form: the part of `CustomerResponse` the form reads (the
 * contract of 3.1-T2b, `new-job-page.spec.ts`). From a list row, `addresses` holds at most the first Address.
 */
export interface ChosenCustomer {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  /** Every phone as 10 digits, in the saved order; empty when none. */
  readonly phones: readonly string[];
  readonly addresses: readonly { readonly text: string }[];
}

/**
 * Stub for 3.2-T2b; 3.2-T2c builds it. The Choose customer screen (Design Note 3.2-T2b), shown by the New Job page in
 * place of its form, which stays mounted: "‹ New job", the title "Choose customer", the search, the active Customers
 * A–Z, and New customer, which opens the Customer form over it. `chosen` returns a Customer from a row, from Save in
 * the form or from **Choose {name}** in its duplicate banner; `closed` is "‹ New job".
 */
@Component({
  selector: 'app-choose-customer',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseCustomer {
  readonly chosen = output<ChosenCustomer>();
  readonly closed = output<void>();
}
