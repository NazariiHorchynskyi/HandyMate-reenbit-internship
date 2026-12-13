import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Stub until the build of 5.9-T2. */
@Component({
  selector: 'app-customer-invoice-layout',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerInvoiceLayout {}
