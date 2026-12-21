import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { TimeoutError, firstValueFrom } from 'rxjs';
import {
  isAlreadyAnswered,
  isChangedElsewhere,
  isGone,
  isNotFound,
  problemOf,
  statusOf,
} from '../../../api/api-errors';
import { ANSWER_SEND_ERROR_MESSAGE, errorMessageFor } from '../../../api/error-messages';
import {
  ApiEstimateAnswer,
  ApiProblemDetailsCode,
  PublicEstimateResponse,
} from '../../../api/generated/api-client';
import { formatCurrency, formatDate } from '../../../shared/formatting/formatting';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { Icon } from '../../../shared/ui/icon/icon';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { CustomerEstimateService } from '../customer-estimate.service';
import {
  DocumentSheet,
  DocumentSheetCompany,
  DocumentSheetCustomer,
  DocumentSheetHeading,
  DocumentStoredTotals,
} from '../../../shared/documents/document-sheet/document-sheet';
import { DocumentLineItem } from '../../../shared/documents/document-views';
import { CustomerAnswerLine } from '../../../shared/documents/customer-link/customer-answer-line/customer-answer-line';
import {
  CustomerEndCard,
  CustomerEndKind,
} from '../../../shared/documents/customer-link/customer-end-card/customer-end-card';
import { customerPageHead } from '../../../shared/documents/customer-link/customer-page-head';
import { CustomerRejectSheet } from '../../../shared/documents/customer-link/customer-reject-sheet/customer-reject-sheet';
import { RejectSendResult } from '../../../shared/documents/customer-link/customer-reject-sheet/reject-send-result';
import { CustomerUpdatedBanner } from '../../../shared/documents/customer-link/customer-updated-banner/customer-updated-banner';
import { CustomerVersionWatch } from '../../../shared/documents/customer-link/customer-version-watch';

export {
  IDLE_STOP_MS,
  VERSION_CHECK_INTERVAL_MS,
} from '../../../shared/documents/customer-link/customer-version-watch';

export { REJECT_COMMENT_MAX_LENGTH } from '../../../shared/documents/customer-link/customer-reject-sheet/customer-reject-sheet';

/** What a failed answer came to: the page showed its outcome (`done`), Try again (`failed`), or a comment error. */
const DONE: RejectSendResult = { kind: 'done' };
const FAILED: RejectSendResult = { kind: 'failed' };

/** What the page shows: the read is running, the Estimate, or one of the three end states. */
export type CustomerEstimateState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'document'; readonly estimate: PublicEstimateResponse }
  | { readonly kind: 'expired' }
  | { readonly kind: 'canceled' }
  | { readonly kind: 'error' };

/**
 * The Customer's page of an Estimate link at `/e/:token` (Design Note 4.7-T2; layouts `layouts/customer-estimate/`):
 * public, with no header, no tab bar and no sign-in. It reads the Estimate by the token and draws it with the shared
 * `DocumentSheet` (each company phone a call link; never "Approved on" under Total). On top: "This estimate was just
 * updated." with **Refresh** after a change, and "You approved this estimate on MM/DD/YYYY." once approved. With no
 * answer yet, the sticky bar has **Reject** and **Approve** (Design Note 4.8-T2); after any answer it has none.
 *
 * **Approve** opens the confirm dialog ("Approve this estimate?", **Yes, approve**, **Not yet**); **Reject** opens a
 * compact sheet with a comment (**Send** inactive while it is empty). Both send the version the page loaded (the
 * comment trimmed, at most 1,000 characters) and show the answer from the `200` body: the green line "You approved
 * this estimate on …" or the amber "You rejected this estimate on …", with no buttons. A second tap while sending does
 * nothing. `409 resource.changed_elsewhere` closes the overlay and shows the "just updated" banner,
 * `409 estimate.already_answered` shows the saved answer, `404` and `410` their cards, and no signal keeps the overlay
 * with "Couldn't send…" and **Try again**; the comment is kept.
 *
 * End states, each one centred card and nothing else: `404` "This link has expired." (unknown, deleted or expired alike),
 * `410` "This estimate was canceled.", and for no answer, `429` or `5xx` "Couldn't load." with **Try again**, which
 * reads again; the focus goes to the card's title.
 *
 * While the Estimate shows and the tab is visible, the page asks for its version every 60 seconds and when the tab
 * comes back into view, one check at a time. The timer stops while the banner is up and after 60 minutes with no tap,
 * key, wheel or return to the tab; the next of them checks at once and starts it again. Each check: a higher version shows the banner, `404` or `410` the matching card, any
 * other failure nothing. **Refresh** reads the Estimate again; a failure keeps the banner and the Estimate. The watch
 * also watches the Estimate on the Customer hub (Design Note live updates T4), so a change by the Provider runs the same
 * check within seconds.
 *
 * While the page shows, the robots meta is `noindex` and the Provider app's install tags (the web app manifest and the
 * iOS app title) are taken out of `<head>`, so "Add to Home Screen" saves this page, not the Provider app; leaving it
 * puts them back as they were and stops the timer and the listener. The tab title names the Estimate and the business.
 *
 * The version check, the cards, the banner, the answer lines and the `<head>` handling are the shared parts of
 * `shared/documents/customer-link/` (Design Note 5.9-T2, decision 3), which the Invoice link's page uses too; so is the
 * Reject sheet (`CustomerRejectSheet`, Design Note 5.10-T2, decision 1), which owns its sending cycle and calls this
 * page's `sendReject`.
 */
@Component({
  selector: 'app-customer-estimate-page',
  imports: [
    ConfirmDialog,
    CustomerAnswerLine,
    CustomerEndCard,
    CustomerRejectSheet,
    CustomerUpdatedBanner,
    DocumentSheet,
    Icon,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './customer-estimate-page.html',
  styleUrl: './customer-estimate-page.scss',
  providers: [CustomerVersionWatch],
  host: {
    tabindex: '-1',
    '[attr.aria-busy]': "state().kind === 'loading' ? 'true' : null",
    '(pointerdown)': 'wake()',
    '(keydown)': 'wake()',
    '(wheel)': 'wake()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerEstimatePage {
  private readonly estimates = inject(CustomerEstimateService);
  private readonly watch = inject(CustomerVersionWatch);
  private readonly titleService = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  private readonly endCardView = viewChild(CustomerEndCard);
  private readonly approveButton = viewChild<ElementRef<HTMLButtonElement>>('approveButton');
  private readonly rejectButton = viewChild<ElementRef<HTMLButtonElement>>('rejectButton');

  private readonly stateValue = signal<CustomerEstimateState>({ kind: 'loading' });
  protected readonly state = this.stateValue.asReadonly();

  /** A check found a version above the one shown: the "just updated" banner. */
  private readonly updatedState = signal(false);
  protected readonly updated = this.updatedState.asReadonly();

  /** **Refresh** is reading the Estimate. */
  private readonly refreshingState = signal(false);
  protected readonly refreshing = this.refreshingState.asReadonly();

  /** The Approve dialog is open. */
  private readonly confirmingState = signal(false);
  protected readonly confirming = this.confirmingState.asReadonly();

  /** The Reject sheet is open. */
  private readonly rejectingState = signal(false);
  protected readonly rejecting = this.rejectingState.asReadonly();

  /** Approve is on its way: no second one starts (the Reject sheet keeps its own sending state). */
  private readonly sendingState = signal(false);
  protected readonly sending = this.sendingState.asReadonly();

  /** The last Approve found no signal: the dialog says so and offers **Try again**. */
  private readonly sendFailedState = signal(false);
  protected readonly sendFailed = this.sendFailedState.asReadonly();

  protected readonly sendFailedText = ANSWER_SEND_ERROR_MESSAGE;

  /**
   * The comment as typed. It lives on the page, so closing and opening the sheet again keeps an unsent comment; a
   * Reject that ends with an answered Estimate clears it.
   */
  protected readonly comment = signal('');

  /** The highest version a check has seen, so an older answer to Refresh keeps the banner. */
  private readonly latestVersion = signal(0);

  /** The version of the Estimate on screen, or `null` while none shows: the version check runs only with one. */
  private readonly shownVersion = computed(() => {
    const state = this.state();
    return state.kind === 'document' ? state.estimate.version : null;
  });

  /** What the sheet, the answer line and the bar show, from the Estimate. */
  protected readonly view = computed(() => {
    const state = this.state();
    if (state.kind !== 'document') {
      return null;
    }
    const estimate = state.estimate;
    const company: DocumentSheetCompany = {
      logoUrl: estimate.company.logoUrl ?? undefined,
      businessName: estimate.company.businessName ?? undefined,
      phones: estimate.company.phones ?? [],
      address: estimate.company.address ?? undefined,
    };
    const heading: DocumentSheetHeading = {
      number: estimate.number,
      createdOn: estimate.createdOn,
    };
    const customer: DocumentSheetCustomer = {
      name: estimate.customer.name,
      address: estimate.customer.address ?? undefined,
      phone: estimate.customer.phone ?? undefined,
    };
    // The public items have no id: the row's place stands in for it (the list never changes on this page).
    const items: DocumentLineItem[] = estimate.items.map((item, index) => ({
      id: `item-${index}`,
      name: item.name,
      unitPrice: item.unitPrice,
      type: item.type,
      taxable: item.taxable,
      quantity: item.quantity,
    }));
    // The totals the server stored, as they are (Design Note 4.3-T2 build, B1).
    const stored: DocumentStoredTotals = {
      subtotal: estimate.subtotal,
      taxName: estimate.taxName ?? undefined,
      taxRate: estimate.taxRate ?? undefined,
      tax: estimate.tax ?? undefined,
      total: estimate.total,
    };
    return {
      company,
      heading,
      customer,
      title: estimate.jobTitle,
      items,
      stored,
      approvedLine: estimate.approvedOn
        ? `You approved this estimate on ${formatDate(estimate.approvedOn)}.`
        : null,
      // The amber twin of the green line (Design Note 4.8-T2): the API says NotApproved, the page says rejected.
      rejectedLine: estimate.notApprovedOn
        ? `You rejected this estimate on ${formatDate(estimate.notApprovedOn)}.`
        : null,
      number: estimate.number,
      business: estimate.company.businessName ?? null,
      total: formatCurrency(estimate.total),
      answerable: !estimate.approvedOn && !estimate.notApprovedOn,
    };
  });

  /** The end state the card shows, or `null`. */
  protected readonly endKind = computed<CustomerEndKind | null>(() => {
    const kind = this.state().kind;
    return kind === 'expired' || kind === 'canceled' || kind === 'error' ? kind : null;
  });

  constructor() {
    // Only while this page shows: no other page of the app carries it (Design Note 4.7-T2, decision 9).
    customerPageHead();

    // While the Estimate shows and the tab is in view; the watch stops with the page.
    this.watch.start({
      read: () => this.estimates.version(this.token),
      shown: this.shownVersion,
      paused: this.updated,
      found: (version) => {
        this.latestVersion.update((latest) => Math.max(latest, version));
        const state = this.stateValue();
        if (state.kind === 'document' && version > state.estimate.version) {
          this.updatedState.set(true);
        }
      },
      ended: (error) => this.end(error),
      live: { kind: 'estimate', token: () => this.token },
    });

    void this.load();
  }

  /**
   * A tap, a key or the wheel on the page: the idle count starts again, and a page that had gone idle checks at once
   * and starts its timer again.
   */
  protected wake(): void {
    this.watch.wake();
  }

  /** **Try again** on "Couldn't load.": the focus waits on the page, so it does not fall to `<body>` with the button. */
  protected tryAgain(): void {
    this.host.focus();
    void this.load();
  }

  /** **Refresh** in the banner: one read at a time; a failure keeps the banner and the Estimate shown. */
  protected async refresh(): Promise<void> {
    if (this.refreshingState()) {
      return;
    }
    this.refreshingState.set(true);
    try {
      const estimate = await firstValueFrom(this.estimates.get(this.token));
      // A version check ended the page (404 or 410) while this read was on its way: the card stays.
      if (this.destroyRef.destroyed || this.stateValue().kind !== 'document') {
        return;
      }
      this.show(estimate);
      // Refresh went with the banner: the focus stays on the page.
      afterNextRender(() => this.keepFocus(), { injector: this.injector });
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      // A check may already have ended the page: the card it shows stays.
      if (this.stateValue().kind === 'document' && (isNotFound(error) || isGone(error))) {
        this.end(error);
      }
    } finally {
      this.refreshingState.set(false);
    }
  }

  /** **Approve**: opens the confirm dialog; nothing is sent yet. */
  protected approve(): void {
    this.sendFailedState.set(false);
    this.confirmingState.set(true);
  }

  /** **Not yet**, Esc or the scrim: the dialog closes and nothing is sent. */
  protected cancelApprove(): void {
    if (this.sendingState()) {
      return;
    }
    this.confirmingState.set(false);
    this.sendFailedState.set(false);
    this.returnFocusTo(this.approveButton());
  }

  /**
   * **Yes, approve** (and **Try again**): sends the version the page loaded, one at a time. `200`: the body is shown;
   * a failure goes through `failed`, and anything it does not answer keeps the dialog with Try again.
   */
  protected async confirmApprove(): Promise<void> {
    const state = this.stateValue();
    if (state.kind !== 'document' || this.sendingState()) {
      return;
    }
    this.sendingState.set(true);
    this.sendFailedState.set(false);
    try {
      const estimate = await firstValueFrom(
        this.estimates.approve(this.token, state.estimate.version),
      );
      if (this.destroyRef.destroyed) {
        return;
      }
      this.closeAnswering();
      this.show(estimate);
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      const result = await this.failed(error, 'approve');
      if (this.destroyRef.destroyed) {
        return;
      }
      if (result.kind === 'invalid') {
        // A comment error has no field here: the dialog closes and the Estimate is read again, as another 4xx.
        this.closeAnswering();
        await this.refresh();
      } else if (result.kind === 'failed') {
        this.sendFailedState.set(true);
      }
    } finally {
      this.sendingState.set(false);
    }
  }

  /** **Reject**: opens the sheet; a comment typed before and not sent is still there. */
  protected reject(): void {
    this.rejectingState.set(true);
  }

  /** ✕, Esc, the scrim or a swipe (the sheet ignores them while sending): nothing is sent; the comment stays. */
  protected closeReject(): void {
    this.rejectingState.set(false);
    this.returnFocusTo(this.rejectButton());
  }

  /** The sheet's outcome is shown: it goes, if the outcome has not taken it away already. */
  protected rejectFinished(): void {
    this.rejectingState.set(false);
  }

  /**
   * The sheet's request (**Send** and **Try again**, the comment already trimmed and checked): the version the page
   * loaded. `200`: the body is shown; a failure goes through `failed`. An arrow function, so `this` stays the page.
   */
  protected readonly sendReject = async (comment: string): Promise<RejectSendResult> => {
    const state = this.stateValue();
    if (state.kind !== 'document') {
      return DONE;
    }
    try {
      const estimate = await firstValueFrom(
        this.estimates.reject(this.token, state.estimate.version, comment),
      );
      if (!this.destroyRef.destroyed) {
        // Sent: the next Reject (after a Revise and Refresh, on this same page) starts with an empty field.
        this.comment.set('');
        this.closeAnswering();
        this.show(estimate);
      }
      return DONE;
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return DONE;
      }
      return this.failed(error, 'reject');
    }
  };

  /**
   * What a failed answer means, for Approve and Reject alike. `409 already_answered`: the Estimate is read again and
   * shows its saved answer (else the problem body's `answer`). `409 changed_elsewhere`: the banner, the focus on the
   * button that opened the overlay. `404`/`410`: their cards. A `comment` field error: `invalid` with its message. A
   * timeout: one quiet read, in case the answer was saved. Another 4xx but 408/429: the overlay closes and the Estimate
   * is read again. Everything else (no signal, 429, 5xx, no answer found): `failed`, Try again.
   */
  private async failed(error: unknown, answering: 'approve' | 'reject'): Promise<RejectSendResult> {
    const state = this.stateValue();
    if (state.kind !== 'document') {
      return DONE;
    }
    const status = statusOf(error);
    if (isAlreadyAnswered(error)) {
      const fresh = await this.readAnswered();
      if (this.destroyRef.destroyed) {
        return DONE;
      }
      const answer = problemOf(error)?.['answer'] as ApiEstimateAnswer | undefined;
      if (fresh) {
        this.showAnswered(fresh, answering);
        return DONE;
      }
      if (answer) {
        this.showAnswered(
          {
            ...state.estimate,
            approvedOn: answer.approvedOn,
            notApprovedOn: answer.notApprovedOn,
            customerComment: answer.customerComment,
          },
          answering,
        );
        return DONE;
      }
    } else if (isChangedElsewhere(error)) {
      const button = answering === 'reject' ? this.rejectButton() : this.approveButton();
      this.closeAnswering();
      this.latestVersion.update((latest) => Math.max(latest, state.estimate.version + 1));
      this.updatedState.set(true);
      this.returnFocusTo(button);
      return DONE;
    } else if (isNotFound(error) || isGone(error)) {
      this.closeAnswering();
      this.end(error);
      return DONE;
    } else if (error instanceof TimeoutError) {
      const fresh = await this.readAnswered();
      if (this.destroyRef.destroyed) {
        return DONE;
      }
      if (fresh) {
        this.showAnswered(fresh, answering);
        return DONE;
      }
    } else {
      const message = this.commentFieldError(error);
      if (message !== null) {
        return { kind: 'invalid', message };
      }
      if (
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 429
      ) {
        this.closeAnswering();
        await this.refresh();
        return DONE;
      }
    }
    return FAILED;
  }

  /**
   * A saved answer found after a failed Send (`409 already_answered`, or a timeout whose read finds it) is shown. After
   * a Reject the comment is cleared, as after a `200`: the next Reject (after a Revise and Refresh) starts empty.
   */
  private showAnswered(estimate: PublicEstimateResponse, answering: 'approve' | 'reject'): void {
    if (answering === 'reject') {
      this.comment.set('');
    }
    this.show(estimate);
    this.keepFocusAfterRender();
  }

  /** Reads the Estimate once, quietly; it counts only when it carries an answer. */
  private async readAnswered(): Promise<PublicEstimateResponse | null> {
    try {
      const estimate = await firstValueFrom(this.estimates.get(this.token));
      return estimate.approvedOn || estimate.notApprovedOn ? estimate : null;
    } catch {
      return null;
    }
  }

  private keepFocusAfterRender(): void {
    afterNextRender(() => this.keepFocus(), { injector: this.injector });
  }

  /** The message of a `400` on `comment` (`estimate.comment_required` or `estimate.comment_too_long`), else `null`. */
  private commentFieldError(error: unknown): string | null {
    const errors = problemOf(error)?.['errors'] as { field?: string; code?: string }[] | undefined;
    const found = errors?.find?.(
      (item) =>
        item.field === 'comment' &&
        (item.code === ApiProblemDetailsCode.Estimate_comment_required ||
          item.code === ApiProblemDetailsCode.Estimate_comment_too_long),
    );
    return found ? errorMessageFor(found.code) : null;
  }

  /** Closes the dialog and the sheet after an answer (an unsent comment stays on the page). */
  private closeAnswering(): void {
    this.resetAnswering();
    afterNextRender(() => this.keepFocus(), { injector: this.injector });
  }

  /** No dialog, sheet or send state survives a re-shown document or an end card (the sheet's state goes with it). */
  private resetAnswering(): void {
    this.confirmingState.set(false);
    this.rejectingState.set(false);
    this.sendFailedState.set(false);
  }

  /** The focus goes back to the button that opened the dialog or sheet, once it has closed. */
  private returnFocusTo(button: ElementRef<HTMLButtonElement> | undefined): void {
    afterNextRender(
      () => {
        if (button?.nativeElement.isConnected) {
          button.nativeElement.focus();
        }
      },
      { injector: this.injector },
    );
  }

  /** Reads the Estimate and shows it, or the end state its failure means. */
  private async load(): Promise<void> {
    this.stateValue.set({ kind: 'loading' });
    try {
      const estimate = await firstValueFrom(this.estimates.get(this.token));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.show(estimate);
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      this.end(error);
    }
  }

  /** The Estimate on screen; the banner stays while a check has seen a newer version than this one. */
  private show(estimate: PublicEstimateResponse): void {
    this.resetAnswering();
    this.updatedState.set(this.latestVersion() > estimate.version);
    this.stateValue.set({ kind: 'document', estimate });
    const business = estimate.company.businessName;
    this.titleService.setTitle(
      business ? `Estimate ${estimate.number} from ${business}` : `Estimate ${estimate.number}`,
    );
  }

  /** `404` → "This link has expired.", `410` → "This estimate was canceled.", anything else → "Couldn't load.". */
  private end(error: unknown): void {
    this.resetAnswering();
    this.updatedState.set(false);
    this.stateValue.set(
      isGone(error)
        ? { kind: 'canceled' }
        : isNotFound(error)
          ? { kind: 'expired' }
          : { kind: 'error' },
    );
    const always = this.stateValue().kind === 'error';
    afterNextRender(() => this.focusCard(always), { injector: this.injector });
  }

  /**
   * The card's title takes the focus: always for "Couldn't load." (as `LoadError`), and for the other cards when the
   * focus was on the page or lost with what the card replaced.
   */
  private focusCard(always: boolean): void {
    this.endCardView()?.focus(always, this.host);
  }

  /** The focus fell to `<body>` with a button that went: it goes to the page. */
  private keepFocus(): void {
    const active = this.document.activeElement;
    if (active === null || active === this.document.body) {
      this.host.focus();
    }
  }
}
