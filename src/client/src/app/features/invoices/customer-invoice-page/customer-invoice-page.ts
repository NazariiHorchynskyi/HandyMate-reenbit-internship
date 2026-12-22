import { DOCUMENT } from '@angular/common';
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
  linkedSignal,
  untracked,
  viewChild,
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
import { errorMessageFor } from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiInvoiceAnswer,
  PublicInvoiceResponse,
} from '../../../api/generated/api-client';
import { CustomerAnswerLine } from '../../../shared/documents/customer-link/customer-answer-line/customer-answer-line';
import {
  CustomerEndCard,
  CustomerEndKind,
} from '../../../shared/documents/customer-link/customer-end-card/customer-end-card';
import { CustomerRejectSheet } from '../../../shared/documents/customer-link/customer-reject-sheet/customer-reject-sheet';
import { RejectSendResult } from '../../../shared/documents/customer-link/customer-reject-sheet/reject-send-result';
import { CustomerUpdatedBanner } from '../../../shared/documents/customer-link/customer-updated-banner/customer-updated-banner';
import { CustomerVersionWatch } from '../../../shared/documents/customer-link/customer-version-watch';
import {
  DocumentSheet,
  DocumentSheetCompany,
  DocumentSheetCustomer,
  DocumentSheetHeading,
  DocumentStoredTotals,
} from '../../../shared/documents/document-sheet/document-sheet';
import { DocumentLineItem } from '../../../shared/documents/document-views';
import { formatCurrency, formatDate } from '../../../shared/formatting/formatting';
import { customerPaidLineOf } from '../../../shared/invoices/payment-methods';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { CustomerInvoiceFooter } from '../customer-invoice-footer/customer-invoice-footer';
import { FROM_INVOICE_STATE } from '../customer-invoice-navigation';
import { CustomerInvoiceService, PAY_CHECK_TIMEOUT_MS } from '../customer-invoice.service';
import { CustomerInvoiceStore, isPendingInvoice } from '../customer-invoice.store';

/** What a Reject came to (Design Note 5.10-T2, decision 2): the page shows the outcome, or the sheet offers Try again. */
const DONE: RejectSendResult = { kind: 'done' };
const FAILED: RejectSendResult = { kind: 'failed' };

/**
 * The Customer's page of an Invoice link at `/i/:token` (Design Note 5.9-T2; layouts `layouts/customer-invoice/`): the
 * Invoice of `CustomerInvoiceStore` drawn with the shared `DocumentSheet` as an Invoice ("Invoice I-0001",
 * "Created MM/DD/YYYY · Due on receipt"; each company phone a call link). On top: "This invoice was just updated." with
 * **Refresh** once a newer version exists, the green "You paid this invoice on MM/DD/YYYY." ("… in cash on …" after the
 * Provider's Paid in cash, `customerPaidLineOf`, BUG-058) with the check once paid, or the amber
 * "You rejected this invoice on MM/DD/YYYY.". A Pending Invoice has the sticky bar with **Reject** and **Pay $187.43**,
 * which opens the Payment page (`pay`) with `FROM_INVOICE_STATE`, with no read.
 *
 * **Reject** (Design Note 5.10-T2; layouts `layouts/customer-invoice-reject/`) opens the shared `CustomerRejectSheet`,
 * which owns the sending cycle and calls `sendReject` with the trimmed comment; the comment stays on this page, so it
 * survives closing. `sendReject` sends the shown version and turns the answer into the outcomes of Pay, through the
 * same store methods: `200` → the amber line, no bar; `409 resource.changed_elsewhere` → the "just updated" banner (the
 * focus back on **Reject**); `409 invoice.already_answered` → the saved answer (a quiet read, else the problem body's
 * `invoiceAnswer`, else the Invoice read again); `404` and `410` → their card; a timeout → one quiet read within
 * `PAY_CHECK_TIMEOUT_MS`, which shows an answer or a card it finds; `400` on `comment` → its message under the field;
 * another `4xx` → the Invoice read again with the sheet still busy (an answer or a card closes it; still Pending, or a
 * failed read, keeps it with Try again, which sends the version now shown). No signal, `408`, `429`, `5xx` (and a
 * timeout whose read finds nothing) keep the sheet with "Couldn't send…" and **Try again**. While the banner is up,
 * **Reject** is inactive as **Pay** (BUG-056); a sheet opened before the banner showed stays, and its `409` shows the
 * banner again.
 *
 * End states, each one centred card and nothing else: `404` "This link has expired.", `410` "This invoice was
 * canceled.", and for no answer, `429` or `5xx` "Couldn't load." with **Try again**, which reads again; the focus goes
 * to the card's title.
 *
 * It provides the `CustomerVersionWatch`, so the version check runs only while this page shows: every 60 seconds and on
 * a return to the tab (a higher version → the banner; `404`/`410` → the card), stopped while the banner is up and after
 * 60 idle minutes. Shown again after the Payment page, it checks once at once. The tab title names the Invoice and the
 * business.
 */
@Component({
  selector: 'app-customer-invoice-page',
  imports: [
    CustomerAnswerLine,
    CustomerEndCard,
    CustomerInvoiceFooter,
    CustomerRejectSheet,
    CustomerUpdatedBanner,
    DocumentSheet,
    Skeleton,
  ],
  templateUrl: './customer-invoice-page.html',
  styleUrl: './customer-invoice-page.scss',
  providers: [CustomerVersionWatch],
  host: {
    tabindex: '-1',
    '[attr.aria-busy]': "store.state().kind === 'loading' ? 'true' : null",
    '(pointerdown)': 'wake()',
    '(keydown)': 'wake()',
    '(wheel)': 'wake()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerInvoicePage {
  protected readonly store = inject(CustomerInvoiceStore);
  private readonly invoices = inject(CustomerInvoiceService);
  private readonly watch = inject(CustomerVersionWatch);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly endCardView = viewChild(CustomerEndCard);

  /**
   * The Reject sheet is open (it shows only while the Invoice is Pending). It closes when a version check ends the page
   * (the watch's `ended`; Refresh sits behind the sheet, and every Reject outcome closes it itself), and another link's
   * token starts it closed, so a later Invoice never opens with it; a new Invoice shown in place of the last one (a
   * read again behind the sheet) keeps it.
   */
  private readonly rejectingState = linkedSignal({
    source: this.store.token,
    computation: () => false,
  });
  protected readonly rejecting = this.rejectingState.asReadonly();

  /**
   * The comment as typed. It lives on the page, so closing and opening the sheet again keeps an unsent comment; an
   * answered Invoice clears it, and another link's token starts it empty.
   */
  protected readonly comment = linkedSignal({ source: this.store.token, computation: () => '' });

  /** What the sheet, the answer line and the bar show, from the Invoice. */
  protected readonly view = computed(() => {
    const invoice = this.store.invoice();
    if (!invoice) {
      return null;
    }
    const company: DocumentSheetCompany = {
      logoUrl: invoice.company.logoUrl ?? undefined,
      businessName: invoice.company.businessName ?? undefined,
      phones: invoice.company.phones ?? [],
      address: invoice.company.address ?? undefined,
    };
    const heading: DocumentSheetHeading = { number: invoice.number, createdOn: invoice.createdOn };
    const customer: DocumentSheetCustomer = {
      name: invoice.customer.name,
      address: invoice.customer.address ?? undefined,
      phone: invoice.customer.phone ?? undefined,
    };
    // The public items have no id: the row's place stands in for it (the list never changes on this page).
    const items: DocumentLineItem[] = invoice.items.map((item, index) => ({
      id: `item-${index}`,
      name: item.name,
      unitPrice: item.unitPrice,
      type: item.type,
      taxable: item.taxable,
      quantity: item.quantity,
    }));
    // The totals the server stored, as they are.
    const stored: DocumentStoredTotals = {
      subtotal: invoice.subtotal,
      taxName: invoice.taxName ?? undefined,
      taxRate: invoice.taxRate ?? undefined,
      tax: invoice.tax ?? undefined,
      total: invoice.total,
    };
    return {
      company,
      heading,
      customer,
      title: invoice.jobTitle,
      items,
      stored,
      paidLine: invoice.paidOn ? customerPaidLineOf(invoice.paidOn, invoice.paymentMethod) : null,
      rejectedLine: invoice.rejectedOn
        ? `You rejected this invoice on ${formatDate(invoice.rejectedOn)}.`
        : null,
      payLabel: `Pay ${formatCurrency(invoice.total)}`,
      pending: isPendingInvoice(invoice),
    };
  });

  /**
   * The Invoice shown is out of date (the "just updated" banner) or Refresh is reading it: **Reject** and **Pay $X** are
   * inactive, so the Customer never pays or rejects a version that may have changed (BUG-056; BA decision, 21 Dec 2026).
   */
  protected readonly stale = computed(() => this.store.updated() || this.store.refreshing());

  /** The end state the card shows, or `null`. */
  protected readonly endKind = computed<CustomerEndKind | null>(() => {
    const kind = this.store.state().kind;
    return kind === 'expired' || kind === 'canceled' || kind === 'error' ? kind : null;
  });

  constructor() {
    this.watch.start({
      read: () => this.invoices.version(this.store.token()),
      shown: computed(() => this.store.invoice()?.version ?? null),
      paused: this.store.updated,
      found: (version) => this.store.seen(version),
      ended: (error) => {
        // The card replaces the Invoice: the sheet goes with it.
        this.rejectingState.set(false);
        this.store.end(error);
      },
    });

    // Shown again after the Payment page: the version is checked once at once, and the focus, lost with the Payment
    // page, waits on this page.
    if (this.store.takePaymentShown() && this.store.invoice()) {
      void this.watch.check();
      afterNextRender(() => this.keepFocus());
    }

    // The tab names the Invoice and the business; "Invoice" while loading and on a card.
    effect(() => {
      const invoice = this.store.invoice();
      const business = invoice?.company.businessName;
      this.titleService.setTitle(
        !invoice
          ? 'Invoice'
          : business
            ? `Invoice ${invoice.number} from ${business}`
            : `Invoice ${invoice.number}`,
      );
    });

    // Each card takes the focus to its title once drawn: always for "Couldn't load.".
    effect(() => {
      const kind = this.store.state().kind;
      if (kind === 'expired' || kind === 'canceled' || kind === 'error') {
        untracked(() =>
          afterNextRender(() => this.endCardView()?.focus(kind === 'error', this.host), {
            injector: this.injector,
          }),
        );
      }
    });
  }

  /** A tap, a key or the wheel on the page: activity for the version check. */
  protected wake(): void {
    this.watch.wake();
  }

  /** **Try again** on "Couldn't load.": the focus waits on the page, so it does not fall to `<body>` with the button. */
  protected tryAgain(): void {
    this.host.focus();
    void this.store.load();
  }

  /** **Refresh** in the banner: a successful read takes the banner away, and the focus stays on the page. */
  protected async refresh(): Promise<void> {
    await this.store.refresh();
    // The page may have been left meanwhile: nothing to focus.
    if (this.destroyRef.destroyed) {
      return;
    }
    afterNextRender(() => this.keepFocus(), { injector: this.injector });
  }

  /**
   * **Reject**: opens the sheet; a comment typed before and not sent is still there. Nothing is sent; nothing opens
   * while the Invoice is stale.
   */
  protected reject(): void {
    if (this.stale()) {
      return;
    }
    this.rejectingState.set(true);
  }

  /** ✕, Esc or the scrim (the sheet ignores them while sending): nothing is sent; the sheet gives the focus to Reject. */
  protected closeReject(): void {
    this.rejectingState.set(false);
  }

  /** The sheet's outcome is shown: it goes, if the outcome has not taken it away already. */
  protected rejectFinished(): void {
    this.rejectingState.set(false);
  }

  /**
   * The sheet's request (**Send** and **Try again**): the shown version and the trimmed comment. `200` shows the
   * Rejected Invoice; a failure goes through `rejectFailed`. The store (the layout's) takes each outcome. An arrow
   * function, so `this` stays the page.
   */
  protected readonly sendReject = async (comment: string): Promise<RejectSendResult> => {
    const invoice = this.store.invoice();
    if (!invoice) {
      return DONE;
    }
    try {
      const rejected = await firstValueFrom(
        this.invoices.reject(this.store.token(), invoice.version, comment),
      );
      return this.answered(() => this.store.show(rejected));
    } catch (error) {
      return this.rejectFailed(error, invoice);
    }
  };

  /** **Pay $X**: the Payment page of the same Invoice, marked as opened from here; nothing while the Invoice is stale. */
  protected pay(): void {
    if (this.stale()) {
      return;
    }
    void this.router.navigate(['/i', this.store.token(), 'pay'], { state: FROM_INVOICE_STATE });
  }

  /**
   * What a failed Reject means, as a failed Pay on the Payment page (Design Note 5.10-T2, decision 2): the outcomes
   * that answer it close the sheet and show on this page; a `comment` error is `invalid`; no signal, `408`, `429`,
   * `5xx`, and a timeout whose quiet read finds no answer or card are `failed`.
   */
  private async rejectFailed(
    error: unknown,
    invoice: PublicInvoiceResponse,
  ): Promise<RejectSendResult> {
    if (isInvoiceAlreadyAnswered(error)) {
      const fresh = await this.store.read();
      const answer = problemOf(error)?.['invoiceAnswer'] as ApiInvoiceAnswer | undefined;
      if (fresh.kind === 'invoice' && !isPendingInvoice(fresh.invoice)) {
        return this.answered(() => this.store.show(fresh.invoice));
      }
      if (fresh.kind === 'failed' && (isNotFound(fresh.error) || isGone(fresh.error))) {
        return this.ended(fresh.error);
      }
      if (answer && (answer.paidOn || answer.rejectedOn)) {
        return this.answered(() =>
          this.store.show({
            ...invoice,
            paidOn: answer.paidOn,
            paymentMethod: answer.paymentMethod,
            rejectedOn: answer.rejectedOn,
            customerComment: answer.customerComment,
          }),
        );
      }
      // No answer anywhere: the Invoice as the server has it now.
      return this.readAgain();
    }
    if (isChangedElsewhere(error)) {
      // The sheet goes and gives the focus back to Reject, which stays, inactive under the banner until Refresh.
      this.rejectingState.set(false);
      this.store.markUpdated(invoice.version);
      return DONE;
    }
    if (isNotFound(error) || isGone(error)) {
      return this.ended(error);
    }
    if (error instanceof TimeoutError) {
      // The rejection may have been saved: one quiet, shorter read before offering Try again.
      const fresh = await this.store.read(PAY_CHECK_TIMEOUT_MS);
      if (fresh.kind === 'invoice' && !isPendingInvoice(fresh.invoice)) {
        return this.answered(() => this.store.show(fresh.invoice));
      }
      if (fresh.kind === 'invoice' && fresh.invoice.version > invoice.version) {
        // Still Pending, but changed since it was shown: the "just updated" banner, as a 409 changed elsewhere (Reject
        // inactive under it until Refresh).
        this.rejectingState.set(false);
        this.store.markUpdated(invoice.version);
        return DONE;
      }
      if (fresh.kind === 'failed' && (isNotFound(fresh.error) || isGone(fresh.error))) {
        return this.ended(fresh.error);
      }
      return FAILED;
    }
    const message = this.commentFieldError(error);
    if (message !== null) {
      return { kind: 'invalid', message };
    }
    const status = statusOf(error);
    if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) {
      return this.readAgain();
    }
    return FAILED;
  }

  /**
   * The sheet goes, `update` shows the outcome, and the focus, lost with the bar, waits on the page. The Invoice is
   * answered (by this Send, one before it that timed out, or a saved answer found), so the comment is cleared: the next
   * Reject (after a Revise and Refresh, on this same page) starts with an empty field.
   */
  private answered(update: () => void): RejectSendResult {
    this.rejectingState.set(false);
    this.comment.set('');
    update();
    this.keepFocusAfterRender();
    return DONE;
  }

  /** `404` or `410`: the sheet goes and the card shows (it takes the focus). */
  private ended(error: unknown): RejectSendResult {
    this.rejectingState.set(false);
    this.store.end(error);
    return DONE;
  }

  /**
   * The Invoice is read again while the sheet stays busy: a card (`404`, `410`) or an answer (no longer Pending) closes
   * it and shows; a Pending Invoice (shown behind it, so Try again sends its version) or a failed read keeps it with
   * "Couldn't send…" and **Try again**.
   */
  private async readAgain(): Promise<RejectSendResult> {
    const read = await this.store.reload();
    if (read === 'ended') {
      this.rejectingState.set(false);
      return DONE;
    }
    const shown = this.store.invoice();
    if (read === 'shown' && shown && !isPendingInvoice(shown)) {
      return this.answered(() => undefined);
    }
    return FAILED;
  }

  /** The message of a `400` on `comment` (`invoice.comment_required` or `invoice.comment_too_long`), else `null`. */
  private commentFieldError(error: unknown): string | null {
    const errors = problemOf(error)?.['errors'] as { field?: string; code?: string }[] | undefined;
    const found = errors?.find?.(
      (item) =>
        item.field === 'comment' &&
        (item.code === ApiFieldErrorCode.Invoice_comment_required ||
          item.code === ApiFieldErrorCode.Invoice_comment_too_long),
    );
    return found ? errorMessageFor(found.code) : null;
  }

  private keepFocusAfterRender(): void {
    if (!this.destroyRef.destroyed) {
      afterNextRender(() => this.keepFocus(), { injector: this.injector });
    }
  }

  /** The focus fell to `<body>` with a button that went: it goes to the page. */
  private keepFocus(): void {
    const active = this.document.activeElement;
    if (this.host.isConnected && (active === null || active === this.document.body)) {
      this.host.focus();
    }
  }
}
