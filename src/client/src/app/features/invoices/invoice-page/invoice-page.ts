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
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, TimeoutError, firstValueFrom, map, switchMap, timeout } from 'rxjs';
import { isNotFound, readsAgainAfterGenerate, statusOf } from '../../../api/api-errors';
import { JOB_STATUS_SAVE_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  InvoiceResponse,
  InvoiceStatus,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { DocumentComment } from '../../../shared/documents/document-comment/document-comment';
import { DocumentFooter } from '../../../shared/documents/document-footer/document-footer';
import { DocumentLinkField } from '../../../shared/documents/document-link-field/document-link-field';
import {
  DocumentSheet,
  DocumentSheetCompany,
  DocumentSheetCustomer,
  DocumentSheetHeading,
  DocumentStoredTotals,
} from '../../../shared/documents/document-sheet/document-sheet';
import {
  DOCUMENT_LOAD_ERROR_MESSAGE,
  invoiceReviseUrlOf,
  invoiceUrlOf,
} from '../../../shared/documents/document-views';
import { worksUntilOf } from '../../../shared/documents/link-time';
import { formatCurrency } from '../../../shared/formatting/formatting';
import { documentBackOf } from '../../../shared/history/document-back';
import { openingStateOf } from '../../../shared/history/opening-state';
import { originOf, returnStateOf } from '../../../shared/history/return-target';
import { routeParam } from '../../../shared/history/route-param';
import { invoiceStatusLook } from '../../../shared/invoices/invoice-statuses';
import { paidLabelOf } from '../../../shared/invoices/payment-methods';
import { jobUrlOf } from '../../../shared/jobs/job-url';
import { liveRefresh } from '../../../shared/realtime/live-refresh';
import { DocumentChangedEvent } from '../../../shared/realtime/realtime-contract';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { InvoiceService, PAY_IN_CASH_CHECK_TIMEOUT_MS } from '../invoice.service';

/** The words of the toasts (Design Note 5.3-T2, data flow 7 and 8). */
const LINK_COPIED_MESSAGE = 'Link copied.';
/** The info banner of a change made elsewhere (Story 6.7, live updates T3, decision 10). */
const UPDATED_MESSAGE = 'This invoice was just updated.';
/** In place of the content once the Invoice is deleted or a read answers `404` (live updates T3, decision 9). */
const GONE_MESSAGE = 'This invoice no longer exists.';

/**
 * The saved Invoice at `/jobs/:jobId/invoices/:id` (Design Note 5.3-T2; layouts `layouts/invoice-screen/`), the
 * Invoice twin of the Estimate screen: read-only, the worded back of the return target ("‹ Job", or any other target
 * such as "‹ Invoices" on a row of its own) and "Invoice I-0001" centred, no bell. Under the header: the status chip,
 * the shared sheet as an Invoice ("Created MM/DD/YYYY · Due on receipt"), then the link footer in the sticky action
 * bar above the tab bar. Jobs stays the active tab (the URL's), except from the Invoices tab of Estimates & Invoices,
 * where the tab bar marks More (`documentBackOf`, Design Note 5.5-T2, decision 4).
 *
 * A Pending Invoice has **Edit** on the right of the header, which opens the Edit invoice form `…/edit` (5.7/5.8-T2) as a new
 * entry with the return target this screen was opened with; **Paid in cash** at the end of the sheet, under Total;
 * and the footer. Rejected, Paid and Canceled have none of them (Design Note 5.10-T2; layouts
 * `layouts/customer-invoice-reject/`):
 * - Rejected: "Dana asked:" and the Customer's comment in quotes (plain text, line breaks kept) between the chip and
 *   the sheet, and **Revise** in the sticky bar, which opens the Revise invoice form `…/revise` (5.11-T2) as a new
 *   entry with the return target this screen was opened with;
 * - Paid: "Paid MM/DD/YYYY", or "Paid in cash MM/DD/YYYY", under Total; no buttons.
 *
 * **Paid in cash** opens the confirm dialog "Paid in cash?" ("Invoice I-0001 for **Total $187.43**", **Yes, paid** and
 * **Cancel**, the focus on Cancel; Cancel, Esc and the scrim send nothing). **Yes, paid** sends
 * `POST /api/invoices/{id}/paid-in-cash` with the shown version once and shows the answer (no second read). A failure
 * closes the dialog. A refusal (`400 invoice.not_pending`, `409`, `404`, any other `4xx` but `408` and `429`) or no
 * answer within 15 seconds reads the Invoice once more: no longer Pending → it shows, with no banner; still Pending →
 * it shows with the save banner; `404` → not found; a failed read → the save banner. No signal, `408`, `429` and
 * `5xx` show the save banner "Couldn't save…" at once. Its **Try again** sends again (the version shown), with or
 * without a link.
 *
 * The footer: **Generate link** sends `POST /api/invoices/{id}/link` once and shows the answer (no second read); when
 * the Invoice is no longer Pending, changed elsewhere or is gone it is read again, with no banner; any other failure
 * shows "Couldn't save…" with **Try again**. **Copy link** writes the link to the clipboard: "Link copied." or, when
 * the browser refuses, the link in a read-only field under the sheet until the screen is left. The link is never
 * logged.
 *
 * States: a skeleton after 300 ms, "Couldn't load. Check your signal and try again." with **Try again**, which reads
 * the Invoice again; a read that answers `404` shows "This invoice no longer exists." in place of the content, the
 * header's back kept.
 *
 * Live updates (Story 6.7, live updates T3): a `DocumentChanged` of this Invoice, gathered for 300 ms and held while the
 * screen's own request (Generate link, Paid in cash, a read) is on its way, shows the info banner "This invoice was
 * just updated." with **Refresh** (one read; the banner goes with the Invoice it was about), unless the screen already
 * shows that version or above (a `LinkGenerated`, which keeps the version, counts only while no link shows); a
 * `Deleted` shows "This invoice no longer exists."; events of an Invoice shown before (the screen is reused for another
 * id) count for nothing. An open "Paid in cash?" confirm stays: the banner shows with it.
 * After each (re)connect the Invoice is read once, quietly: the banner when its version is higher, the not-found state
 * on a `404`. With no connection the screen works as before.
 */
@Component({
  selector: 'app-invoice-page',
  imports: [
    Banner,
    ConfirmDialog,
    DocumentComment,
    DocumentFooter,
    DocumentLinkField,
    DocumentSheet,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StatusChip,
    StickyActionBar,
  ],
  template: `
    <div class="page">
      @if (notFound()) {
        <p class="message" role="alert">{{ goneText }}</p>
      } @else {
        <app-screen-state [state]="state()" [errorText]="loadErrorText" (retry)="invoice.reload()">
          <ng-template appScreenSkeleton>
            <app-skeleton class="sheet-skeleton" />
          </ng-template>
          <ng-template appScreenContent>
            @if (view(); as v) {
              @if (updated()) {
                <app-banner
                  class="banner"
                  variant="info"
                  announce="status"
                  actionLabel="Refresh"
                  [busy]="invoice.isLoading() || paying()"
                  (action)="refresh()"
                  >{{ updatedText }}</app-banner
                >
              }
              @if (failed() && v.pending && !v.link) {
                <app-banner
                  #failureBanner
                  class="banner"
                  variant="danger"
                  announce="alert"
                  actionLabel="Try again"
                  [busy]="generating()"
                  (action)="generate()"
                  >{{ saveErrorText }}</app-banner
                >
              }
              @if (cashFailed() && v.pending) {
                <app-banner
                  #cashBanner
                  class="banner"
                  variant="danger"
                  announce="alert"
                  actionLabel="Try again"
                  [busy]="paying()"
                  (action)="payInCash()"
                  >{{ saveErrorText }}</app-banner
                >
              }
              <div #status class="status" tabindex="-1">
                <app-status-chip [word]="v.look.word" [family]="v.look.family" />
              </div>
              @if (v.comment !== null) {
                <app-document-comment
                  class="comment"
                  [customerName]="v.customer.name"
                  [comment]="v.comment"
                />
              }
              <app-document-sheet
                kind="invoice"
                [company]="v.company"
                [heading]="v.heading"
                [title]="v.title"
                [customer]="v.customer"
                [items]="v.items"
                [stored]="v.stored"
                [paidOn]="v.paidOn"
                [paidLabel]="v.paidLabel"
              >
                @if (v.pending) {
                  <button
                    appSheetEnd
                    class="paid-in-cash"
                    type="button"
                    [attr.aria-disabled]="invoice.isLoading() || paying() ? 'true' : null"
                    (click)="paidInCash()"
                  >
                    Paid in cash
                  </button>
                }
              </app-document-sheet>
              <!-- After a refused copy: under the sheet, so it scrolls with the page (as the Estimate screen). -->
              @if (copyFailed() && v.pending && v.link; as link) {
                <app-document-link-field class="link-field" [link]="link" />
              }
            }
          </ng-template>
        </app-screen-state>
      }
    </div>
    @if (view(); as v) {
      <!-- Gone: no footer and no Revise; an open "Paid in cash?" confirm stays until it is answered. -->
      @if (!notFound() && v.pending) {
        <app-document-footer
          [link]="v.link"
          [worksUntil]="v.worksUntil"
          [generating]="generating() || invoice.isLoading()"
          (generateRequested)="generate()"
          (copyRequested)="copyLink()"
        />
      } @else if (!notFound() && v.rejected) {
        <app-sticky-action-bar>
          <button class="primary" type="button" (click)="revise()">Revise</button>
        </app-sticky-action-bar>
      }
      @if (confirming() && v.pending) {
        <app-confirm-dialog
          heading="Paid in cash?"
          actionLabel="Yes, paid"
          keepLabel="Cancel"
          actionVariant="primary"
          [busy]="paying()"
          (confirmed)="payInCash()"
          (cancelled)="cancelPaidInCash()"
        >
          <p class="dialog-line">
            Invoice <span class="nowrap">{{ v.heading.number }}</span> for
            <strong class="nowrap">Total {{ v.total }}</strong>
          </p>
        </app-confirm-dialog>
      }
    }
  `,
  styleUrl: './invoice-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicePage {
  private readonly invoices = inject(InvoiceService);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(ClipboardService);
  /** In the shell only: without it (outside the shell, some tests) the browser's time zone is used. */
  private readonly currentUser = inject(CurrentUserService, { optional: true });
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly jobId = routeParam(this.route.snapshot, 'jobId');
  /** Where the Invoice was opened from (the Job's row, or a later Invoices list). */
  private readonly origin = originOf(openingStateOf(this.router, inject(Location)), this.jobId);

  private readonly failureBanner = viewChild<Banner>('failureBanner');
  private readonly cashBanner = viewChild<Banner>('cashBanner');
  private readonly statusBlock = viewChild<ElementRef<HTMLElement>>('status');
  private readonly document = inject(DOCUMENT);
  private readonly footer = viewChild(DocumentFooter);
  private readonly linkField = viewChild(DocumentLinkField);

  protected readonly loadErrorText = DOCUMENT_LOAD_ERROR_MESSAGE;
  protected readonly saveErrorText = JOB_STATUS_SAVE_ERROR_MESSAGE;
  protected readonly updatedText = UPDATED_MESSAGE;
  protected readonly goneText = GONE_MESSAGE;

  /** The shell's live updates; none outside the shell (some tests), where the screen works as before. */
  private readonly realtime = inject(RealtimeService, { optional: true });

  /** Generate link is on its way. */
  private readonly generatingState = signal(false);
  protected readonly generating = this.generatingState.asReadonly();
  /** The last Generate link failed for a reason Try again can fix. */
  private readonly failedState = signal(false);
  protected readonly failed = this.failedState.asReadonly();
  /**
   * A Copy link was refused on this screen: the link shows in a read-only field under the sheet until the screen is
   * left.
   */
  private readonly copyFailedState = signal(false);
  protected readonly copyFailed = this.copyFailedState.asReadonly();
  /** The Paid in cash dialog is open. */
  private readonly confirmingState = signal(false);
  protected readonly confirming = this.confirmingState.asReadonly();
  /** **Edit** or **Revise** has asked the router to open its form and it has not answered yet. */
  private readonly openingFormState = signal(false);
  /** Paid in cash is on its way: no second one starts, and the dialog does not close. */
  private readonly payingState = signal(false);
  protected readonly paying = this.payingState.asReadonly();
  /** The last Paid in cash failed for a reason Try again can fix: the save banner. */
  private readonly cashFailedState = signal(false);
  protected readonly cashFailed = this.cashFailedState.asReadonly();

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly invoice = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.invoices.get(params),
  });

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.invoice));

  /** A live `Deleted`, or a quiet read after a (re)connect that answered `404`; for the Invoice of the route. */
  private readonly goneState = linkedSignal({ source: this.id, computation: () => false });
  /** The Invoice is gone: "This invoice no longer exists." in place of the content (decision 9). */
  protected readonly notFound = computed(
    () =>
      this.goneState() || (this.invoice.status() === 'error' && isNotFound(this.invoice.error())),
  );
  /**
   * The Invoice on screen when a newer one was heard of: the banner shows while it is still the one shown, so it goes
   * with any answer that replaces it (Refresh, Generate link, Paid in cash) and with a failed read.
   */
  private readonly staleState = linkedSignal<string, InvoiceResponse | null>({
    source: this.id,
    computation: () => null,
  });
  /** The info banner "This invoice was just updated." with **Refresh**. */
  protected readonly updated = computed(() => {
    const shown = this.current();
    return shown !== undefined && this.staleState() === shown;
  });

  /** What the screen shows, from the answer. */
  protected readonly view = computed(() => {
    const invoice = this.invoice.hasValue() ? this.invoice.value() : undefined;
    if (!invoice) {
      return null;
    }
    const company: DocumentSheetCompany = {
      logoUrl: invoice.company.logoUrl ?? undefined,
      businessName: invoice.company.businessName ?? undefined,
      phones: invoice.company.phones ?? [],
      address: invoice.company.address ?? undefined,
    };
    const heading: DocumentSheetHeading = {
      number: invoice.number,
      createdOn: invoice.createdOn,
    };
    const customer: DocumentSheetCustomer = {
      name: invoice.customerName,
      address: invoice.address ?? undefined,
      phone: invoice.customerPhone ?? undefined,
    };
    // The totals the server stored, as they are: never worked out again.
    const stored: DocumentStoredTotals = {
      subtotal: invoice.subtotal,
      taxName: invoice.taxName ?? undefined,
      taxRate: invoice.taxRate ?? undefined,
      tax: invoice.tax ?? undefined,
      total: invoice.total,
    };
    const link = invoice.link || null;
    const rejected = invoice.status === InvoiceStatus.Rejected;
    const paid = invoice.status === InvoiceStatus.Paid;
    return {
      pending: invoice.status === InvoiceStatus.Pending,
      rejected,
      // The Customer's words, shown by interpolation only (never as HTML).
      comment: rejected ? invoice.customerComment?.trim() || null : null,
      paidOn: paid ? (invoice.paidOn ?? null) : null,
      paidLabel: paidLabelOf(invoice.paymentMethod),
      total: formatCurrency(invoice.total),
      look: invoiceStatusLook(invoice.status),
      company,
      heading,
      customer,
      title: invoice.jobDescription,
      items: invoice.items,
      stored,
      link,
      worksUntil: link
        ? worksUntilOf(invoice.linkExpiresAt, this.currentUser?.timeZoneId() ?? undefined)
        : null,
    };
  });

  constructor() {
    if (this.realtime) {
      const realtime = this.realtime;
      liveRefresh<DocumentChangedEvent>({
        events: toObservable(this.id).pipe(
          switchMap((id) => (id ? realtime.documentChanges('invoice', id) : EMPTY)),
        ),
        catchUp: realtime.catchUp$,
        // Not the open confirm: the banner shows with it (it is never closed by an event).
        held: () => this.generatingState() || this.payingState() || this.invoice.isLoading(),
        counts: (event) => this.counts(event),
        run: ({ events, catchUp }) => this.applyLive(events, catchUp),
      });
    }
    this.header.setBell(false);
    const { back, activeTab } = documentBackOf(this.origin, jobUrlOf(this.jobId));
    this.header.setBack(back);
    if (activeTab) {
      this.header.setActiveTab(activeTab);
    }
    effect(() => {
      const invoice = this.notFound() ? undefined : this.current();
      this.header.set(
        invoice ? `Invoice ${invoice.number}` : null,
        invoice?.status === InvoiceStatus.Pending
          ? { label: 'Edit', run: () => this.edit(invoice.id) }
          : null,
      );
    });
    this.destroyRef.onDestroy(() => this.header.clear());
  }

  /**
   * **Generate link** and **Try again** of its banner: one request at a time; the answer replaces the screen's
   * Invoice.
   */
  protected async generate(): Promise<void> {
    const invoice = this.invoice.hasValue() ? this.invoice.value() : undefined;
    if (!invoice || this.generatingState()) {
      return;
    }
    this.generatingState.set(true);
    // One save banner at a time: this one's failure is the one to show.
    this.cashFailedState.set(false);
    try {
      const answer = await firstValueFrom(this.invoices.generateLink(invoice.id));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.failedState.set(false);
      this.invoice.set(answer);
      // The tapped button is replaced by Copy link: the focus goes there, not to the page.
      afterNextRender(() => this.footer()?.focusCopy(), { injector: this.injector });
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (readsAgainAfterGenerate(error, ApiFieldErrorCode.Invoice_not_pending)) {
        // The Invoice is not what the screen showed, or is gone: it is read again and shown as it is, no banner.
        this.failedState.set(false);
        this.invoice.reload();
        return;
      }
      this.failedState.set(true);
      afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
    } finally {
      this.generatingState.set(false);
    }
  }

  /** **Refresh** of the "just updated" banner: reads the Invoice once; the banner goes when the answer shows. */
  protected refresh(): void {
    if (!this.invoice.isLoading() && !this.payingState()) {
      this.invoice.reload();
    }
  }

  /**
   * The own-change rule, once the hold has ended: an event counts only for an Invoice on screen, and not when the
   * screen already shows it (that version or above; for `LinkGenerated`, which keeps the version, a link).
   */
  private counts(event: DocumentChangedEvent): boolean {
    const shown = this.current();
    // Not an Invoice shown before: the screen is reused for another id, and its events may still be gathered.
    if (!shown || this.notFound() || event.documentId !== shown.id) {
      return false;
    }
    switch (event.change) {
      case 'Deleted':
        return true;
      case 'LinkGenerated':
        return !shown.link;
      default:
        return event.version !== null && event.version > shown.version;
    }
  }

  /** What the gathered events and a (re)connect do: the not-found state, the banner, or one quiet read. */
  private async applyLive(
    events: readonly DocumentChangedEvent[],
    catchUp: boolean,
  ): Promise<void> {
    const shown = this.current();
    if (!shown) {
      return;
    }
    // Only the delete of the Invoice on screen, not of one shown before in this reused screen.
    if (events.some((event) => event.change === 'Deleted' && event.documentId === shown.id)) {
      this.goneState.set(true);
      return;
    }
    if (events.length > 0) {
      this.staleState.set(shown);
      return;
    }
    if (catchUp) {
      await this.checkLatest(shown);
    }
  }

  /**
   * After a (re)connect nothing is replayed: the Invoice is read once, quietly (the shown one stays), and the banner
   * shows when the server has a newer one; `404` → the not-found state; any other failure changes nothing.
   */
  private async checkLatest(shown: InvoiceResponse): Promise<void> {
    let latest: InvoiceResponse;
    try {
      latest = await firstValueFrom(this.invoices.get(shown.id));
    } catch (error) {
      if (!this.destroyRef.destroyed && this.current() === shown && isNotFound(error)) {
        this.goneState.set(true);
      }
      return;
    }
    if (this.destroyRef.destroyed || this.current() !== shown) {
      return;
    }
    if (latest.version > shown.version || (latest.link && !shown.link)) {
      this.staleState.set(shown);
    }
  }

  /** **Copy link**: the toast, or the link in a read-only field when the browser refuses. Nothing is sent. */
  protected async copyLink(): Promise<void> {
    const link = this.view()?.link;
    if (!link) {
      return;
    }
    // No `await` before this call: Safari refuses the clipboard once the tap's user gesture is lost.
    const copied = await this.clipboard.copy(link);
    if (this.destroyRef.destroyed) {
      return;
    }
    if (copied) {
      this.toast.show(LINK_COPIED_MESSAGE);
    } else {
      this.copyFailedState.set(true);
      // The hint and the field appear under the sheet: the focus goes to the field, which selects the whole link.
      afterNextRender(() => this.linkField()?.focus(), { injector: this.injector });
    }
  }

  /** **Paid in cash**: opens the dialog; nothing is sent yet. Nothing while the Invoice is read again or one is sending. */
  protected paidInCash(): void {
    if (this.invoice.isLoading() || this.payingState()) {
      return;
    }
    this.confirmingState.set(true);
  }

  /** **Cancel**, Esc or the scrim (none while sending): nothing is sent; the dialog gives the focus back. */
  protected cancelPaidInCash(): void {
    if (!this.payingState()) {
      this.confirmingState.set(false);
    }
  }

  /**
   * **Yes, paid** and **Try again** of its banner: sends the shown version, one at a time; the answer (Paid, in cash)
   * replaces the screen's Invoice and the dialog closes. A failure closes the dialog too: a refusal or a timeout reads
   * the Invoice once more (`readAfterCash`); no signal, `408`, `429` and `5xx` show the save banner.
   */
  protected async payInCash(): Promise<void> {
    const invoice = this.current();
    if (!invoice || this.payingState() || this.invoice.isLoading()) {
      return;
    }
    this.payingState.set(true);
    // One save banner at a time: this one's failure is the one to show.
    this.failedState.set(false);
    try {
      const answer = await firstValueFrom(this.invoices.payInCash(invoice.id, invoice.version));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.cashFailedState.set(false);
      this.confirmingState.set(false);
      this.invoice.set(answer);
      // Paid in cash, which had the focus, goes with the buttons: the focus goes to the status, so "Paid" is read.
      this.focusStatusAfterRender();
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      this.confirmingState.set(false);
      if (error instanceof TimeoutError || this.readsAgainAfterCash(error)) {
        // Refused (the Invoice is not what the screen showed, or is gone), or no answer (it may have been saved):
        // the Invoice is read once more before saying anything.
        await this.readAfterCash(invoice.id);
        return;
      }
      this.showCashFailed();
    } finally {
      this.payingState.set(false);
    }
  }

  /**
   * **Revise** of a Rejected Invoice: the Revise invoice form, with this screen's return target in the state. Nothing
   * while the Invoice is read again or Paid in cash is sending: the form would open over a screen that is about to change.
   */
  protected async revise(): Promise<void> {
    const invoice = this.current();
    if (!invoice || this.invoice.isLoading() || this.payingState()) {
      return;
    }
    await this.openForm(invoiceReviseUrlOf(this.jobId, invoice.id));
  }

  /**
   * Opens the form at `url` with this screen's return target in the state. A second tap on **Edit** or **Revise** while
   * the form is opening would push a second history entry, so it does nothing.
   */
  private async openForm(url: string): Promise<void> {
    if (this.openingFormState()) {
      return;
    }
    this.openingFormState.set(true);
    try {
      await this.router.navigateByUrl(url, { state: returnStateOf(this.origin) });
    } finally {
      this.openingFormState.set(false);
    }
  }

  /**
   * The read after a refused or timed-out Paid in cash, with Paid in cash still inactive: an Invoice no longer Pending
   * shows with no banner (the focus to the status); a Pending one shows with the save banner, so Try again sends its
   * version; `404` → the screen's not-found state; any other failure → the save banner over the Invoice as shown.
   */
  private async readAfterCash(id: string): Promise<void> {
    let fresh: InvoiceResponse;
    try {
      fresh = await firstValueFrom(
        this.invoices.get(id).pipe(timeout(PAY_IN_CASH_CHECK_TIMEOUT_MS)),
      );
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (isNotFound(error)) {
        this.cashFailedState.set(false);
        this.invoice.reload();
        return;
      }
      this.showCashFailed();
      return;
    }
    if (this.destroyRef.destroyed) {
      return;
    }
    this.invoice.set(fresh);
    if (fresh.status === InvoiceStatus.Pending) {
      this.showCashFailed();
      return;
    }
    this.cashFailedState.set(false);
    this.focusStatusAfterRender();
  }

  /** The save banner with **Try again**, which takes the focus. */
  private showCashFailed(): void {
    this.cashFailedState.set(true);
    afterNextRender(() => this.cashBanner()?.focus(), { injector: this.injector });
  }

  /**
   * A failed Paid in cash the screen answers by reading again: those of Generate link (`400 invoice.not_pending`,
   * `409`, `404`) and any other `4xx` but `408` and `429`. No signal, `408`, `429` and `5xx` get the save banner.
   */
  private readsAgainAfterCash(error: unknown): boolean {
    if (readsAgainAfterGenerate(error, ApiFieldErrorCode.Invoice_not_pending)) {
      return true;
    }
    const status = statusOf(error);
    return (
      status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429
    );
  }

  /** Once drawn, the focus goes to the status when it was lost (on `<body>`, or on an element that went). */
  private focusStatusAfterRender(): void {
    afterNextRender(
      () => {
        const active = this.document.activeElement;
        if (active === null || active === this.document.body || !active.isConnected) {
          this.statusBlock()?.nativeElement.focus();
        }
      },
      { injector: this.injector },
    );
  }

  /** The Invoice on screen, or `undefined` while none is. */
  private current(): InvoiceResponse | undefined {
    return this.invoice.hasValue() ? this.invoice.value() : undefined;
  }

  /** **Edit** in the header: the Edit invoice form, with this screen's return target in the state. */
  private edit(id: string): void {
    void this.openForm(`${invoiceUrlOf(this.jobId, id)}/edit`);
  }
}
