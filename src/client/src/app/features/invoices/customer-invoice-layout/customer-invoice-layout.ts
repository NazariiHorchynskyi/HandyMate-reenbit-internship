import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { customerPageHead } from '../../../shared/documents/customer-link/customer-page-head';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerInvoiceStore } from '../customer-invoice.store';

/**
 * The public frame of an Invoice link at `/i/:token` (Design Note 5.9-T2, decision 2): the parent of the Invoice page
 * (`''`) and the Payment page (`pay`), with no header, no tab bar and no sign-in. It provides the `CustomerInvoiceStore`
 * both pages show, and reads the Invoice again whenever the `token` changes (a link opened in the same tab). While it
 * lives, the robots meta is `noindex` and the Provider app's install tags are out of `<head>` (`customerPageHead`), so
 * moving between the two pages keeps them as they are. It also provides a `ToastService` with its outlet. The
 * Reject sheet (5.10-T2) no longer shows "Coming soon" through it.
 */
@Component({
  selector: 'app-customer-invoice-layout',
  imports: [RouterOutlet, ToastOutlet],
  providers: [CustomerInvoiceStore, ToastService],
  template: '<router-outlet /><app-toast-outlet />',
  styleUrl: './customer-invoice-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerInvoiceLayout {
  constructor() {
    customerPageHead();

    const store = inject(CustomerInvoiceStore);
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => store.open(params.get('token') ?? ''));
  }
}
