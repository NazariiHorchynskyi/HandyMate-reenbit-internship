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
  untracked,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { CustomerAnswerLine } from '../../../shared/documents/customer-link/customer-answer-line/customer-answer-line';
import {
  CustomerEndCard,
  CustomerEndKind,
} from '../../../shared/documents/customer-link/customer-end-card/customer-end-card';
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
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerInvoiceFooter } from '../customer-invoice-footer/customer-invoice-footer';
import { CustomerInvoiceService } from '../customer-invoice.service';
import { CustomerInvoiceStore, isPendingInvoice } from '../customer-invoice.store';

/** The toast of **Reject** until its sheet comes (5.10-T2), as **Paid in cash** on the Provider's screen (5.3-T2). */
const COMING_SOON_MESSAGE = 'Coming soon';

/** The navigation state of **Pay $X**: the Payment page was opened by the Invoice page, so Back returns to it. */
export const FROM_INVOICE_STATE = { fromInvoice: true } as const;

/** The navigation state `state` is `FROM_INVOICE_STATE`'s: the Invoice page opened the Payment page. */
export function isFromInvoice(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as { fromInvoice?: unknown }).fromInvoice === FROM_INVOICE_STATE.fromInvoice
  );
}

/**
 * The Customer's page of an Invoice link at `/i/:token` (Design Note 5.9-T2; layouts `layouts/customer-invoice/`): the
 * Invoice of `CustomerInvoiceStore` drawn with the shared `DocumentSheet` as an Invoice ("Invoice I-0001",
 * "Created MM/DD/YYYY · Due on receipt"; each company phone a call link). On top: "This invoice was just updated." with
 * **Refresh** once a newer version exists, the green "Paid MM/DD/YYYY." with the check once paid, or the amber
 * "You rejected this invoice on MM/DD/YYYY.". A Pending Invoice has the sticky bar with **Reject** (the toast
 * "Coming soon", nothing sent, until 5.10-T2) and **Pay $187.43**, which opens the Payment page (`pay`) with
 * `FROM_INVOICE_STATE`, with no read.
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
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly endCardView = viewChild(CustomerEndCard);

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
      paidLine: invoice.paidOn ? `Paid ${formatDate(invoice.paidOn)}.` : null,
      rejectedLine: invoice.rejectedOn
        ? `You rejected this invoice on ${formatDate(invoice.rejectedOn)}.`
        : null,
      payLabel: `Pay ${formatCurrency(invoice.total)}`,
      pending: isPendingInvoice(invoice),
    };
  });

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
      ended: (error) => this.store.end(error),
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
    // Pay $X may have opened the Payment page meanwhile: this page has gone.
    if (this.destroyRef.destroyed) {
      return;
    }
    afterNextRender(() => this.keepFocus(), { injector: this.injector });
  }

  /** **Reject**: "Coming soon" until 5.10-T2 brings its sheet; nothing is sent. */
  protected reject(): void {
    this.toast.show(COMING_SOON_MESSAGE, { icon: false });
  }

  /** **Pay $X**: the Payment page of the same Invoice, marked as opened from here. */
  protected pay(): void {
    void this.router.navigate(['/i', this.store.token(), 'pay'], { state: FROM_INVOICE_STATE });
  }

  /** The focus fell to `<body>` with a button that went: it goes to the page. */
  private keepFocus(): void {
    const active = this.document.activeElement;
    if (this.host.isConnected && (active === null || active === this.document.body)) {
      this.host.focus();
    }
  }
}
