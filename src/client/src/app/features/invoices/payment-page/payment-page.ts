import { DOCUMENT, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TimeoutError, firstValueFrom } from 'rxjs';
import {
  isChangedElsewhere,
  isGone,
  isInvoiceAlreadyAnswered,
  isNotFound,
  problemOf,
  statusOf,
} from '../../../api/api-errors';
import { PAY_ERROR_TITLE } from '../../../api/error-messages';
import { ApiInvoiceAnswer, PublicInvoiceResponse } from '../../../api/generated/api-client';
import { formatCurrency } from '../../../shared/formatting/formatting';
import { openingStateOf } from '../../../shared/history/opening-state';
import { Banner } from '../../../shared/ui/banner/banner';
import { LOAD_ERROR_TEXT } from '../../../shared/ui/load-error/load-error';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { CustomerInvoiceFooter } from '../customer-invoice-footer/customer-invoice-footer';
import { isFromInvoice } from '../customer-invoice-page/customer-invoice-page';
import { CustomerInvoiceService } from '../customer-invoice.service';
import { CustomerInvoiceStore, isPendingInvoice } from '../customer-invoice.store';

/**
 * The simulated Payment page of an Invoice link at `/i/:token/pay` (Design Note 5.9-T2; layouts `payment_page_360`,
 * `payment_error_360`): the header "Payment", then one card with the business, "Invoice I-0001 · {Job}", "Amount to
 * pay" and the Total, and the amber notice "This is a test payment. No real money is charged.", and the sticky bar with
 * **Cancel** and **Pay**. The page is the confirmation: no dialog before Pay.
 *
 * It shows the Invoice of `CustomerInvoiceStore` (opened directly, the store reads it first, with the skeleton), and
 * only a Pending one: anything else (Paid, Rejected, `404`, `410`, "Couldn't load.") opens `/i/{token}` in place of
 * this entry, which shows the answer or the card.
 *
 * **Cancel** and every return go back to the Invoice: `Location.back()` when the Invoice page opened this one (its
 * navigation state `fromInvoice`), else `/i/{token}` in place of this entry, so the history never holds the Payment page
 * behind the Invoice. **Pay** sends the shown version once (a second tap does nothing; **Cancel** is inactive
 * meanwhile), then: `200` → the Paid Invoice; `409 invoice.already_answered` → the saved answer (read again, else the
 * problem body's `invoiceAnswer`); `409 resource.changed_elsewhere` → the Invoice with the "just updated" banner; `404`
 * and `410` → the card; a timeout → one quiet read, a Paid Invoice there as after `200`; another `4xx` → the Invoice
 * read again. No signal, `429` and `5xx` (and a timeout with no payment) keep the page with the danger banner
 * "Couldn't pay." above the card and **Try again** in place of **Pay**.
 */
@Component({
  selector: 'app-payment-page',
  imports: [Banner, CustomerInvoiceFooter, Skeleton],
  templateUrl: './payment-page.html',
  styleUrl: './payment-page.scss',
  host: {
    tabindex: '-1',
    '[attr.aria-busy]': "store.state().kind === 'loading' ? 'true' : null",
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentPage {
  protected readonly store = inject(CustomerInvoiceStore);
  private readonly invoices = inject(CustomerInvoiceService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly titleService = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** The Invoice page opened this one (**Pay $X**): Back returns to it. */
  private readonly fromInvoice = isFromInvoice(openingStateOf(this.router, this.location));

  /** The Payment card has been drawn once: the focus was placed on the page then. */
  private shownOnce = false;

  /** The page is on its way back to the Invoice: nothing else navigates. */
  private readonly leaving = signal(false);

  /** Pay is on its way: no second one, and Cancel waits. */
  private readonly payingState = signal(false);
  protected readonly paying = this.payingState.asReadonly();

  /** The last Pay found no signal: the danger banner and **Try again**. */
  private readonly failedState = signal(false);
  protected readonly failed = this.failedState.asReadonly();

  protected readonly failedTitle = PAY_ERROR_TITLE;
  protected readonly failedText = LOAD_ERROR_TEXT;

  /** What the card shows, for a Pending Invoice only. */
  protected readonly view = computed(() => {
    const invoice = this.store.invoice();
    if (!invoice || !isPendingInvoice(invoice)) {
      return null;
    }
    return {
      business: invoice.company.businessName ?? null,
      number: invoice.number,
      jobTitle: invoice.jobTitle,
      amount: formatCurrency(invoice.total),
    };
  });

  constructor() {
    // Only a Pending Invoice has a Payment page: anything else shows on the Invoice address, in place of this entry.
    effect(() => {
      const state = this.store.state();
      if (this.leaving() || state.kind === 'loading') {
        return;
      }
      if (state.kind === 'document' && isPendingInvoice(state.invoice)) {
        untracked(() => this.shown());
        return;
      }
      untracked(() => this.returnToInvoice(false));
    });

    effect(() => {
      const invoice = this.store.invoice();
      const business = invoice?.company.businessName;
      this.titleService.setTitle(
        !invoice
          ? 'Payment'
          : business
            ? `Payment for invoice ${invoice.number} from ${business}`
            : `Payment for invoice ${invoice.number}`,
      );
    });
  }

  /** **Cancel**: back to the Invoice, nothing sent; inactive while Pay is on its way or the page is already leaving. */
  protected cancel(): void {
    if (this.payingState() || this.leaving()) {
      return;
    }
    this.returnToInvoice(this.fromInvoice);
  }

  /** **Pay** (and **Try again**): sends the version of the shown Invoice, one Pay at a time. */
  protected async pay(): Promise<void> {
    const invoice = this.store.invoice();
    if (!invoice || this.payingState() || this.leaving()) {
      return;
    }
    this.payingState.set(true);
    this.failedState.set(false);
    try {
      const paid = await firstValueFrom(this.invoices.pay(this.store.token(), invoice.version));
      this.back(() => this.store.show(paid));
    } catch (error) {
      await this.payFailed(error, invoice);
    } finally {
      this.payingState.set(false);
    }
  }

  /**
   * What a failed Pay means: the outcomes that answer it return to the Invoice; no signal, `429`, `5xx`, a timeout with
   * no payment on its read, and an `already_answered` with no answer anywhere keep the page with **Try again**. The
   * store (the layout's) takes each outcome even when this page has gone meanwhile (the browser's Back): the Invoice
   * page then shows it.
   */
  private async payFailed(error: unknown, invoice: PublicInvoiceResponse): Promise<void> {
    if (isInvoiceAlreadyAnswered(error)) {
      const fresh = await this.store.read();
      const answer = problemOf(error)?.['invoiceAnswer'] as ApiInvoiceAnswer | undefined;
      if (fresh && !isPendingInvoice(fresh)) {
        this.back(() => this.store.show(fresh));
        return;
      }
      if (answer && (answer.paidOn || answer.rejectedOn)) {
        this.back(() =>
          this.store.show({
            ...invoice,
            paidOn: answer.paidOn,
            rejectedOn: answer.rejectedOn,
            customerComment: answer.customerComment,
          }),
        );
        return;
      }
    } else if (isChangedElsewhere(error)) {
      this.back(() => this.store.markUpdated());
      return;
    } else if (isNotFound(error) || isGone(error)) {
      this.back(() => this.store.end(error));
      return;
    } else if (error instanceof TimeoutError) {
      // The payment may have been saved: one quiet read before offering Try again, so it is never paid twice.
      const fresh = await this.store.read();
      if (fresh?.paidOn) {
        this.back(() => this.store.show(fresh));
        return;
      }
    } else {
      const status = statusOf(error);
      if (
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 429
      ) {
        this.leaving.set(true);
        await this.store.reload();
        if (!this.destroyRef.destroyed) {
          this.returnToInvoice(this.fromInvoice);
        }
        return;
      }
    }
    this.failedState.set(true);
  }

  /** Changes the store (`update`) for the Invoice page, then returns to it unless this page has already gone. */
  private back(update: () => void): void {
    this.leaving.set(true);
    update();
    if (!this.destroyRef.destroyed) {
      this.returnToInvoice(this.fromInvoice);
    }
  }

  /**
   * A Pending Invoice shows here: the Invoice page, shown again, checks its version at once (Design Note 5.9-T2,
   * decision 4). The first time, the focus, lost with **Pay $X**, goes to this page, so a screen reader reads it.
   */
  private shown(): void {
    this.store.markPaymentShown();
    if (this.shownOnce) {
      return;
    }
    this.shownOnce = true;
    afterNextRender(
      () => {
        const active = this.document.activeElement;
        if (this.host.isConnected && (active === null || active === this.document.body)) {
          this.host.focus();
        }
      },
      { injector: this.injector },
    );
  }

  /**
   * Back to the Invoice: one entry back when the Invoice page opened this one (`back`), else `/i/{token}` in place of
   * this entry.
   */
  private returnToInvoice(back: boolean): void {
    this.leaving.set(true);
    if (back) {
      this.location.back();
    } else {
      void this.router.navigate(['/i', this.store.token()], { replaceUrl: true });
    }
  }
}
