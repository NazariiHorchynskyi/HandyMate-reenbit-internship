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
  signal,
  viewChild,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { FormField, form } from '@angular/forms/signals';
import { Observable, TimeoutError, firstValueFrom } from 'rxjs';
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
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { Icon, IconName } from '../../../shared/ui/icon/icon';
import { LOAD_ERROR_TEXT, LOAD_ERROR_TITLE } from '../../../shared/ui/load-error/load-error';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { Spinner } from '../../../shared/ui/spinner/spinner';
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

/** How often the page asks whether the Estimate changed while it shows (Design Note 4.7-T2, decision 3). */
export const VERSION_CHECK_INTERVAL_MS = 60_000;

/**
 * The 60-second check stops after this long with no activity on the page (no tap, key, wheel or return to the tab),
 * so a tab left open does not ask all day; the next activity checks at once and starts it again.
 */
export const IDLE_STOP_MS = 60 * 60_000;

/** The longest comment a rejection may have, after trimming (the server's `estimate.comment_too_long`). */
export const REJECT_COMMENT_MAX_LENGTH = 1000;

/** What the page shows: the read is running, the Estimate, or one of the three end states. */
export type CustomerEstimateState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'document'; readonly estimate: PublicEstimateResponse }
  | { readonly kind: 'expired' }
  | { readonly kind: 'canceled' }
  | { readonly kind: 'error' };

/** The centred card of an end state. */
interface EndCard {
  readonly icon: IconName;
  /** The icon in the danger colour, else in grey. */
  readonly danger: boolean;
  readonly title: string;
  /** The grey line under the title, if any. */
  readonly text?: string;
  /** **Try again** under the text. */
  readonly retry: boolean;
}

/** The robots meta of the page, as `Meta` finds it. */
const ROBOTS_SELECTOR = "name='robots'";

/** The Provider app's install tags in `index.html`: the web app manifest and the iOS app title. */
const INSTALL_TAGS_SELECTOR = 'link[rel="manifest"], meta[name="apple-mobile-web-app-title"]';

const EXPIRED_CARD: EndCard = {
  icon: 'timer',
  danger: false,
  title: errorMessageFor(ApiProblemDetailsCode.Estimate_link_expired),
  retry: false,
};

const CANCELED_CARD: EndCard = {
  icon: 'ban',
  danger: true,
  title: errorMessageFor(ApiProblemDetailsCode.Estimate_canceled),
  retry: false,
};

const ERROR_CARD: EndCard = {
  icon: 'alert',
  danger: true,
  title: LOAD_ERROR_TITLE,
  text: LOAD_ERROR_TEXT,
  retry: true,
};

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
 * other failure nothing. **Refresh** reads the Estimate again; a failure keeps the banner and the Estimate.
 *
 * While the page shows, the robots meta is `noindex` and the Provider app's install tags (the web app manifest and the
 * iOS app title) are taken out of `<head>`, so "Add to Home Screen" saves this page, not the Provider app; leaving it
 * puts them back as they were and stops the timer and the listener. The tab title names the Estimate and the business.
 */
@Component({
  selector: 'app-customer-estimate-page',
  imports: [
    Banner,
    ConfirmDialog,
    DocumentSheet,
    FieldError,
    FormField,
    Icon,
    Sheet,
    Skeleton,
    Spinner,
    StickyActionBar,
  ],
  templateUrl: './customer-estimate-page.html',
  styleUrl: './customer-estimate-page.scss',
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
  private readonly meta = inject(Meta);
  private readonly titleService = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  private readonly cardTitle = viewChild<ElementRef<HTMLElement>>('cardTitle');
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

  /** An answer is on its way: no second one starts. */
  private readonly sendingState = signal(false);
  protected readonly sending = this.sendingState.asReadonly();

  /** The last send found no signal: the dialog or sheet says so and offers **Try again**. */
  private readonly sendFailedState = signal(false);
  protected readonly sendFailed = this.sendFailedState.asReadonly();

  /** The error under the comment field, if any. */
  private readonly commentErrorState = signal<string | null>(null);
  protected readonly commentError = this.commentErrorState.asReadonly();

  protected readonly sendFailedText = ANSWER_SEND_ERROR_MESSAGE;
  protected readonly commentErrorId = 'reject-comment-error';
  protected readonly commentHintId = 'reject-comment-hint';
  protected readonly commentHint = `Required · up to ${REJECT_COMMENT_MAX_LENGTH.toLocaleString('en-US')} characters`;

  /** The comment as typed. It lives on the page, so closing and opening the sheet again keeps it. */
  private readonly commentModel = signal({ comment: '' });
  protected readonly commentForm = form(this.commentModel);

  /** **Send** is inactive while the comment is empty or has only spaces. */
  protected readonly canSend = computed(() => this.commentModel().comment.trim().length > 0);

  /** A version check is on its way: no other starts until it answers. */
  private readonly checking = signal(false);

  /** The highest version a check has seen, so an older answer to Refresh keeps the banner. */
  private readonly latestVersion = signal(0);

  /** The tab is in view. */
  private readonly visible = signal(this.isVisible());

  /** Timer checks since the last activity on the page; at `IDLE_STOP_MS` the timer stops. */
  private readonly quietChecks = signal(0);

  /** No activity for `IDLE_STOP_MS`: the timer has stopped until the next one. */
  private readonly idle = signal(false);

  /**
   * The 60-second check runs: the Estimate shows, the tab is in view, the banner is not up (it has nothing more to
   * tell until Refresh; a return to the tab still checks for 404 and 410) and the page is not idle.
   */
  private readonly polling = computed(
    () => this.state().kind === 'document' && this.visible() && !this.updated() && !this.idle(),
  );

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

  /** The card of an end state, or `null`. */
  protected readonly endCard = computed<EndCard | null>(() => {
    switch (this.state().kind) {
      case 'expired':
        return EXPIRED_CARD;
      case 'canceled':
        return CANCELED_CARD;
      case 'error':
        return ERROR_CARD;
      default:
        return null;
    }
  });

  constructor() {
    // Only while this page shows: no other page of the app carries it (Design Note 4.7-T2, decision 9). A robots meta
    // that was there before is put back on leave.
    const previousRobots = this.meta.getTag(ROBOTS_SELECTOR)?.content ?? null;
    this.meta.updateTag({ name: 'robots', content: 'noindex' });

    // The Provider app's install tags leave <head> while this page shows, and come back on leave.
    const installTags = [
      ...this.document.head.querySelectorAll<HTMLElement>(INSTALL_TAGS_SELECTOR),
    ];
    for (const tag of installTags) {
      tag.remove();
    }

    const onVisibilityChange = () => {
      const visible = this.isVisible();
      this.visible.set(visible);
      if (visible) {
        this.quietChecks.set(0);
        this.idle.set(false);
        void this.checkVersion();
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);

    // The timer runs only while the Estimate shows and the tab is in view; it stops when either ends and on destroy.
    effect((onCleanup) => {
      if (!this.polling()) {
        return;
      }
      const timer = setInterval(() => this.tick(), VERSION_CHECK_INTERVAL_MS);
      onCleanup(() => clearInterval(timer));
    });

    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
      if (previousRobots === null) {
        this.meta.removeTag(ROBOTS_SELECTOR);
      } else {
        this.meta.updateTag({ name: 'robots', content: previousRobots });
      }
      this.document.head.append(...installTags);
    });

    void this.load();
  }

  /**
   * A tap, a key or the wheel on the page: the idle count starts again, and a page that had gone idle checks at once
   * and starts its timer again.
   */
  protected wake(): void {
    this.quietChecks.set(0);
    if (this.idle()) {
      this.idle.set(false);
      void this.checkVersion();
    }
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

  /** **Yes, approve** (and **Try again**): sends the version the page loaded. */
  protected async confirmApprove(): Promise<void> {
    const state = this.stateValue();
    if (state.kind !== 'document') {
      return;
    }
    await this.send(() => this.estimates.approve(this.token, state.estimate.version));
  }

  /** **Reject**: opens the sheet; the comment typed before is still there. */
  protected reject(): void {
    this.sendFailedState.set(false);
    this.commentErrorState.set(null);
    this.rejectingState.set(true);
  }

  /** ✕, Esc, the scrim or a swipe: the sheet closes and nothing is sent; the comment stays. */
  protected closeReject(): void {
    if (this.sendingState()) {
      return;
    }
    this.rejectingState.set(false);
    this.sendFailedState.set(false);
    this.commentErrorState.set(null);
    this.returnFocusTo(this.rejectButton());
  }

  /** Typing takes the error away: the next **Send** checks again. */
  protected commentEdited(): void {
    this.commentErrorState.set(null);
  }

  /** **Send** (and **Try again**): over 1,000 characters after trimming the error shows and nothing is sent. */
  protected async sendReject(): Promise<void> {
    const state = this.stateValue();
    const comment = this.commentModel().comment.trim();
    if (state.kind !== 'document' || this.sendingState() || comment.length === 0) {
      return;
    }
    if (comment.length > REJECT_COMMENT_MAX_LENGTH) {
      this.commentErrorState.set(errorMessageFor(ApiProblemDetailsCode.Estimate_comment_too_long));
      return;
    }
    await this.send(() => this.estimates.reject(this.token, state.estimate.version, comment));
  }

  /**
   * Sends one answer, one at a time. `200`: the body is shown. `409 estimate.already_answered`: the saved answer is
   * shown. `409 resource.changed_elsewhere`: the banner. `404` and `410`: their cards. `400` on the comment: the
   * message under the field. Anything else (no signal, timeout, `5xx`): the dialog or sheet stays with Try again.
   */
  private async send(call: () => Observable<PublicEstimateResponse>): Promise<void> {
    if (this.sendingState()) {
      return;
    }
    this.sendingState.set(true);
    this.sendFailedState.set(false);
    this.commentErrorState.set(null);
    try {
      const estimate = await firstValueFrom(call());
      if (this.destroyRef.destroyed) {
        return;
      }
      this.closeAnswering();
      this.show(estimate);
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      await this.failed(error);
    } finally {
      this.sendingState.set(false);
    }
  }

  /**
   * What a failed answer means. `409 already_answered`: the Estimate is read again and shows its saved answer (else the
   * problem body's `answer`). `409 changed_elsewhere`: the banner. `404`/`410`: their cards. A `comment` field error:
   * its message. A timeout: one quiet read, in case the answer was saved. Another 4xx but 408/429: the overlay closes and
   * the Estimate is read again. Everything else (no signal, 429, 5xx): Try again.
   */
  private async failed(error: unknown): Promise<void> {
    const state = this.stateValue();
    if (state.kind !== 'document') {
      return;
    }
    const status = statusOf(error);
    if (isAlreadyAnswered(error)) {
      const fresh = await this.readAnswered();
      if (this.destroyRef.destroyed) {
        return;
      }
      const answer = problemOf(error)?.['answer'] as ApiEstimateAnswer | undefined;
      if (fresh) {
        this.show(fresh);
        this.keepFocusAfterRender();
        return;
      }
      if (answer) {
        this.show({
          ...state.estimate,
          approvedOn: answer.approvedOn,
          notApprovedOn: answer.notApprovedOn,
          customerComment: answer.customerComment,
        });
        this.keepFocusAfterRender();
        return;
      }
    } else if (isChangedElsewhere(error)) {
      const button = this.rejectingState() ? this.rejectButton() : this.approveButton();
      this.closeAnswering();
      this.latestVersion.update((latest) => Math.max(latest, state.estimate.version + 1));
      this.updatedState.set(true);
      this.returnFocusTo(button);
      return;
    } else if (isNotFound(error) || isGone(error)) {
      this.closeAnswering();
      this.end(error);
      return;
    } else if (error instanceof TimeoutError) {
      const fresh = await this.readAnswered();
      if (this.destroyRef.destroyed) {
        return;
      }
      if (fresh) {
        this.show(fresh);
        this.keepFocusAfterRender();
        return;
      }
    } else {
      const message = this.commentFieldError(error);
      if (message !== null) {
        this.commentErrorState.set(message);
        return;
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
        return;
      }
    }
    this.sendFailedState.set(true);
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

  /** Closes the dialog and the sheet after an answer (the typed comment stays on the page, unsent). */
  private closeAnswering(): void {
    this.confirmingState.set(false);
    this.rejectingState.set(false);
    this.sendFailedState.set(false);
    this.commentErrorState.set(null);
    afterNextRender(() => this.keepFocus(), { injector: this.injector });
  }

  /** No dialog, sheet or send state survives a re-shown document or an end card. */
  private resetAnswering(): void {
    this.confirmingState.set(false);
    this.rejectingState.set(false);
    this.sendFailedState.set(false);
    this.commentErrorState.set(null);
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

  /** One beat of the 60-second timer: a check, then idle once `IDLE_STOP_MS` has passed with no activity. */
  private tick(): void {
    void this.checkVersion();
    this.quietChecks.update((count) => count + 1);
    if (this.quietChecks() * VERSION_CHECK_INTERVAL_MS >= IDLE_STOP_MS) {
      this.idle.set(true);
    }
  }

  /**
   * Asks for the version, one check at a time, only while the Estimate shows and the tab is in view. A higher version
   * shows the banner; `404` or `410` switches to its card; any other failure changes nothing (the next check tries again).
   */
  private async checkVersion(): Promise<void> {
    if (this.checking() || this.stateValue().kind !== 'document' || !this.isVisible()) {
      return;
    }
    this.checking.set(true);
    try {
      const version = await firstValueFrom(this.estimates.version(this.token));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.latestVersion.update((latest) => Math.max(latest, version));
      const state = this.stateValue();
      if (state.kind === 'document' && version > state.estimate.version) {
        this.updatedState.set(true);
      }
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (this.stateValue().kind === 'document' && (isNotFound(error) || isGone(error))) {
        this.end(error);
      }
    } finally {
      this.checking.set(false);
    }
  }

  /**
   * The card's title takes the focus: always for "Couldn't load." (as `LoadError`), and for the other cards when the
   * focus was on the page or lost with what the card replaced.
   */
  private focusCard(always: boolean): void {
    const title = this.cardTitle()?.nativeElement;
    if (!title) {
      return;
    }
    const active = this.document.activeElement;
    if (always || active === null || active === this.document.body || this.host.contains(active)) {
      title.focus();
    }
  }

  /** The focus fell to `<body>` with a button that went: it goes to the page. */
  private keepFocus(): void {
    const active = this.document.activeElement;
    if (active === null || active === this.document.body) {
      this.host.focus();
    }
  }

  private isVisible(): boolean {
    return this.document.visibilityState !== 'hidden';
  }
}
