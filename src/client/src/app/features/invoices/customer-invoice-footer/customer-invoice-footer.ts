import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';

/**
 * The two-button sticky bar of the Customer's Invoice pages (Design Note 5.9-T2; layouts `customer_invoice_360`,
 * `payment_page_360`): an outlined button and a filled blue one side by side, each a whole row at large text (the
 * outlined one first). **Reject** and **Pay $187.43** on the Invoice page, **Cancel** and **Pay** on the Payment page.
 *
 * While `busy`, the filled button shows the spinner and is `aria-busy` and `aria-disabled`, the outlined one is
 * `aria-disabled`, and taps on either emit nothing. While `inactive`, both are `aria-disabled` (grey, no spinner) and
 * taps on either emit nothing: **Reject** and **Pay $X** while the Invoice shown is out of date (BUG-056).
 */
@Component({
  selector: 'app-customer-invoice-footer',
  imports: [Spinner, StickyActionBar],
  template: `
    <app-sticky-action-bar>
      <div class="buttons">
        <button
          class="secondary"
          type="button"
          [attr.aria-disabled]="busy() || inactive() ? 'true' : null"
          (click)="onSecondary()"
        >
          {{ secondaryLabel() }}
        </button>
        <button
          class="primary"
          type="button"
          [attr.aria-disabled]="busy() || inactive() ? 'true' : null"
          [attr.aria-busy]="busy() ? 'true' : null"
          (click)="onPrimary()"
        >
          @if (busy()) {
            <app-spinner />
          }
          {{ primaryLabel() }}
        </button>
      </div>
    </app-sticky-action-bar>
  `,
  styleUrl: './customer-invoice-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerInvoiceFooter {
  /** The outlined button's words. */
  readonly secondaryLabel = input.required<string>();
  /** The filled blue button's words. */
  readonly primaryLabel = input.required<string>();
  /** The filled button's action is running. */
  readonly busy = input(false);
  /** Neither button can be used now (not working: no spinner). */
  readonly inactive = input(false);

  readonly secondary = output<void>();
  readonly primary = output<void>();

  protected onSecondary(): void {
    if (!this.busy() && !this.inactive()) {
      this.secondary.emit();
    }
  }

  protected onPrimary(): void {
    if (!this.busy() && !this.inactive()) {
      this.primary.emit();
    }
  }
}
