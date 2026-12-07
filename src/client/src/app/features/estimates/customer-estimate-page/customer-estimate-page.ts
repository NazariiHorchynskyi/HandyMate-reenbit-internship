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
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { isGone, isNotFound } from '../../../api/api-errors';
import { errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode, PublicEstimateResponse } from '../../../api/generated/api-client';
import { formatDate } from '../../../shared/formatting/formatting';
import { Banner } from '../../../shared/ui/banner/banner';
import { Icon, IconName } from '../../../shared/ui/icon/icon';
import { LOAD_ERROR_TEXT, LOAD_ERROR_TITLE } from '../../../shared/ui/load-error/load-error';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { CustomerEstimateService } from '../customer-estimate.service';
import {
  EstimateSheet,
  EstimateSheetCompany,
  EstimateSheetCustomer,
  EstimateSheetHeading,
  EstimateStoredTotals,
} from '../estimate-sheet/estimate-sheet';
import { EstimateLineItem } from '../estimate-views';

/** How often the page asks whether the Estimate changed while it shows (Design Note 4.7-T2, decision 3). */
export const VERSION_CHECK_INTERVAL_MS = 60_000;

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
 * `EstimateSheet` (each company phone a call link; never "Approved on" under Total). On top: "This estimate was just
 * updated." with **Refresh** after a change, and "You approved this estimate on MM/DD/YYYY." once approved. With no
 * answer yet, the sticky bar has **Reject** and **Approve** (stubs until 4.8 and 4.9); after any answer it has none.
 *
 * End states, each one centred card and nothing else: `404` "This link has expired." (unknown, deleted or expired alike),
 * `410` "This estimate was canceled.", and for no answer, `429` or `5xx` "Couldn't load." with **Try again**, which
 * reads again; the focus goes to the card's title.
 *
 * While the Estimate shows and the tab is visible, the page asks for its version every 60 seconds and when the tab
 * comes back into view, one check at a time: a higher version shows the banner, `404` or `410` the matching card, any
 * other failure nothing. **Refresh** reads the Estimate again; a failure keeps the banner and the Estimate.
 *
 * The robots `noindex` meta is set while the page shows; leaving it stops the timer and the listener.
 */
@Component({
  selector: 'app-customer-estimate-page',
  imports: [Banner, EstimateSheet, Icon, Skeleton, StickyActionBar],
  templateUrl: './customer-estimate-page.html',
  styleUrl: './customer-estimate-page.scss',
  host: {
    tabindex: '-1',
    '[attr.aria-busy]': "state().kind === 'loading' ? 'true' : null",
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerEstimatePage {
  private readonly estimates = inject(CustomerEstimateService);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  private readonly cardTitle = viewChild<ElementRef<HTMLElement>>('cardTitle');

  private readonly stateValue = signal<CustomerEstimateState>({ kind: 'loading' });
  protected readonly state = this.stateValue.asReadonly();

  /** A check found a version above the one shown: the "just updated" banner. */
  private readonly updatedState = signal(false);
  protected readonly updated = this.updatedState.asReadonly();

  /** **Refresh** is reading the Estimate. */
  private readonly refreshingState = signal(false);
  protected readonly refreshing = this.refreshingState.asReadonly();

  /** A version check is on its way: no other starts until it answers. */
  private readonly checking = signal(false);

  /** The tab is in view. */
  private readonly visible = signal(this.isVisible());

  /** The 60-second check runs: the Estimate shows and the tab is in view. */
  private readonly polling = computed(() => this.state().kind === 'document' && this.visible());

  /** What the sheet, the answer line and the bar show, from the Estimate. */
  protected readonly view = computed(() => {
    const state = this.state();
    if (state.kind !== 'document') {
      return null;
    }
    const estimate = state.estimate;
    const company: EstimateSheetCompany = {
      logoUrl: estimate.company.logoUrl ?? undefined,
      businessName: estimate.company.businessName ?? undefined,
      phones: estimate.company.phones ?? [],
      address: estimate.company.address ?? undefined,
    };
    const heading: EstimateSheetHeading = {
      number: estimate.number,
      createdOn: estimate.createdOn,
    };
    const customer: EstimateSheetCustomer = {
      name: estimate.customer.name,
      address: estimate.customer.address ?? undefined,
      phone: estimate.customer.phone ?? undefined,
    };
    // The public items have no id: the row's place stands in for it (the list never changes on this page).
    const items: EstimateLineItem[] = estimate.items.map((item, index) => ({
      id: `item-${index}`,
      name: item.name,
      unitPrice: item.unitPrice,
      type: item.type,
      taxable: item.taxable,
      quantity: item.quantity,
    }));
    // The totals the server stored, as they are (Design Note 4.3-T2 build, B1).
    const stored: EstimateStoredTotals = {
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
      // The Not approved line is 4.8-T2: until then an answered Estimate only loses its buttons.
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
    // Only while this page shows: no other page of the app carries it (Design Note 4.7-T2, decision 9).
    this.meta.updateTag({ name: 'robots', content: 'noindex' });

    const onVisibilityChange = () => {
      const visible = this.isVisible();
      this.visible.set(visible);
      if (visible) {
        void this.checkVersion();
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);

    // The timer runs only while the Estimate shows and the tab is in view; it stops when either ends and on destroy.
    effect((onCleanup) => {
      if (!this.polling()) {
        return;
      }
      const timer = setInterval(() => void this.checkVersion(), VERSION_CHECK_INTERVAL_MS);
      onCleanup(() => clearInterval(timer));
    });

    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
      this.meta.removeTag("name='robots'");
    });

    void this.load();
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
      if (isNotFound(error) || isGone(error)) {
        this.end(error);
      }
    } finally {
      this.refreshingState.set(false);
    }
  }

  /** **Approve**: a stub until 4.8. */
  protected approve(): void {
    // Approve is sent in 4.8 ("Yes, approve" in the same spot).
  }

  /** **Reject**: a stub until 4.9. */
  protected reject(): void {
    // Reject opens "What would you like changed?" in 4.9.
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

  private show(estimate: PublicEstimateResponse): void {
    this.updatedState.set(false);
    this.stateValue.set({ kind: 'document', estimate });
  }

  /** `404` → "This link has expired.", `410` → "This estimate was canceled.", anything else → "Couldn't load.". */
  private end(error: unknown): void {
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
