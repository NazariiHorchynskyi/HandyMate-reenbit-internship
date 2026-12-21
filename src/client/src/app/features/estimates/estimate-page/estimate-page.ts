import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { EMPTY, filter, firstValueFrom, map, merge, switchMap } from 'rxjs';
import { isNotFound, readsAgainAfterGenerate } from '../../../api/api-errors';
import { JOB_STATUS_SAVE_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  EstimateResponse,
  EstimateStatus,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { estimateStatusLook } from '../../../shared/estimates/estimate-statuses';
import { documentBackOf } from '../../../shared/history/document-back';
import { openingStateOf } from '../../../shared/history/opening-state';
import { returnStateOf, originOf } from '../../../shared/history/return-target';
import { routeParam } from '../../../shared/history/route-param';
import { jobUrlOf } from '../../../shared/jobs/job-url';
import { liveRefresh } from '../../../shared/realtime/live-refresh';
import { DocumentChangedEvent } from '../../../shared/realtime/realtime-contract';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import { Banner } from '../../../shared/ui/banner/banner';
import { Icon } from '../../../shared/ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { EstimateService } from '../estimate.service';
import { DocumentComment } from '../../../shared/documents/document-comment/document-comment';
import { DocumentLinkField } from '../../../shared/documents/document-link-field/document-link-field';
import {
  DocumentSheet,
  DocumentSheetCompany,
  DocumentSheetCustomer,
  DocumentSheetHeading,
  DocumentStoredTotals,
} from '../../../shared/documents/document-sheet/document-sheet';
import { DOCUMENT_LOAD_ERROR_MESSAGE } from '../../../shared/documents/document-views';
import { worksUntilOf } from '../../../shared/documents/link-time';
import { EstimateFooter } from '../estimate-footer/estimate-footer';
import { estimateEditUrlOf, estimateReviseUrlOf } from '../estimate-views';

/** The words of a toast and a banner (Design Note 4.6-T2 build, decisions 2 and 3). */
const LINK_COPIED_MESSAGE = 'Link copied.';
/** Under the status chip while the Job has an Invoice (Story 5.4, Design Note 5.4-T1). */
const INVOICED_MESSAGE = 'To change this estimate, delete the invoice first.';
/** The info banner of a change made elsewhere (Story 6.7, live updates T3, decision 10). */
const UPDATED_MESSAGE = 'This estimate was just updated.';
/** In place of the content once the Estimate is deleted or a read answers `404` (live updates T3, decision 9). */
const GONE_MESSAGE = 'This estimate no longer exists.';

/**
 * The saved Estimate at `/jobs/:jobId/estimates/:id` (Design Notes 4.1-T2 build and 4.6-T2 build; layouts
 * `layouts/estimate-screen/`): read-only, the worded back of the return target ("‹ Job", or "‹ Estimates" on a row of
 * its own) and "Estimate E-0001" centred, no bell. Under the header: the status chip; while the Job has an Invoice and
 * the Estimate is Pending or Rejected, a lock and the grey line "To change this estimate, delete the invoice first."
 * (Story 5.4, Design Note 5.4-T1, mockup frame 15), with no Edit and no Revise; then the Customer's quoted comment on
 * a Rejected Estimate, the shared Estimate sheet (with "Approved on" under Total on an Approved one), then the footer
 * in the sticky action bar above the tab bar.
 *
 * A Draft Estimate (shown as "Pending") has **Edit** on the right of the header (Design Note 4.4-T2): it opens
 * `…/edit` as a new entry and passes on the return target this screen was opened with (else the Job), where Delete
 * returns to. Approved, Rejected and Canceled have none, nor has a Draft whose Job has an Invoice.
 *
 * The footer: **Generate link** sends `POST /api/estimates/{id}/link` once and shows the answer (no second read); when
 * the Estimate changed elsewhere or is gone it is read again, with no banner; any other failure shows "Couldn't
 * save…" with **Try again**. **Copy link** writes the link to the clipboard: "Link copied." or, when the browser
 * refuses, the link in a read-only field under the sheet until the screen is left. **Revise** opens the revise form
 * (4.11-T2) at `…/revise` as a new entry, with the return target this screen was opened with. The link is never logged.
 *
 * States: a skeleton after 300 ms, "Couldn't load. Check your signal and try again." with **Try again**, which reads
 * the Estimate again; a read that answers `404` shows "This estimate no longer exists." in place of the content, the
 * header's back kept.
 *
 * Live updates (Story 6.7, live updates T3): a `DocumentChanged` of this Estimate, gathered for 300 ms and held while
 * the screen's own request (Generate link, a read) is on its way, shows the info banner "This estimate was just
 * updated." with **Refresh** (one read; the banner goes with the Estimate it was about), unless the screen already
 * shows that version or above (a `LinkGenerated`, which keeps the version, counts only while no link shows); a
 * `Deleted` shows "This estimate no longer exists.". The Job's Invoice made or deleted elsewhere changes the lock
 * (`hasInvoice`) with no event of the Estimate: an Invoice `Created` while no Invoice shows, or `Deleted` while one does,
 * shows the same banner. Events of an Estimate shown before (the screen is reused for another id) count for nothing. After each (re)connect the Estimate is read once, quietly: the
 * banner when its version is higher, the not-found state on a `404`. With no connection the screen works as before.
 */
@Component({
  selector: 'app-estimate-page',
  imports: [
    Banner,
    DocumentComment,
    DocumentLinkField,
    DocumentSheet,
    EstimateFooter,
    Icon,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StatusChip,
  ],
  template: `
    <div class="page">
      @if (notFound()) {
        <p class="message" role="alert">{{ goneText }}</p>
      } @else {
        <app-screen-state [state]="state()" [errorText]="loadErrorText" (retry)="estimate.reload()">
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
                  [busy]="estimate.isLoading()"
                  (action)="refresh()"
                  >{{ updatedText }}</app-banner
                >
              }
              @if (failed() && v.status === draft && !v.link) {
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
              <div class="status">
                <app-status-chip [word]="v.look.word" [family]="v.look.family" />
              </div>
              @if (v.invoiced) {
                <p class="invoiced">
                  <app-icon class="invoiced-icon" name="lock" />
                  <span>{{ invoicedText }}</span>
                </p>
              }
              @if (v.comment; as comment) {
                <app-document-comment
                  class="comment"
                  [customerName]="v.customer.name"
                  [comment]="comment"
                />
              }
              <app-document-sheet
                [company]="v.company"
                [heading]="v.heading"
                [title]="v.title"
                [customer]="v.customer"
                [items]="v.items"
                [stored]="v.stored"
                [approvedOn]="v.approvedOn"
              />
              <!-- After a refused copy: under the sheet, so it scrolls with the page (QA fixes, R3). -->
              @if (copyFailed() && v.status === draft && v.link; as link) {
                <app-document-link-field class="link-field" [link]="link" />
              }
            }
          </ng-template>
        </app-screen-state>
      }
    </div>
    @if (!notFound() && view(); as v) {
      <app-estimate-footer
        [status]="v.status"
        [link]="v.link"
        [worksUntil]="v.worksUntil"
        [generating]="generating() || estimate.isLoading()"
        [canRevise]="!v.invoiced"
        (generateRequested)="generate()"
        (copyRequested)="copyLink()"
        (reviseRequested)="revise()"
      />
    }
  `,
  styleUrl: './estimate-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatePage {
  private readonly estimates = inject(EstimateService);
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
  /** Where the Estimate was opened from (the Job's row or the Estimates list). */
  private readonly origin = originOf(openingStateOf(this.router, inject(Location)), this.jobId);

  private readonly failureBanner = viewChild<Banner>('failureBanner');
  private readonly footer = viewChild(EstimateFooter);
  private readonly linkField = viewChild(DocumentLinkField);

  protected readonly draft = EstimateStatus.Draft;

  protected readonly loadErrorText = DOCUMENT_LOAD_ERROR_MESSAGE;
  protected readonly saveErrorText = JOB_STATUS_SAVE_ERROR_MESSAGE;
  protected readonly invoicedText = INVOICED_MESSAGE;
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

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly estimate = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.estimates.get(params),
  });

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.estimate));

  /** A live `Deleted`, or a quiet read after a (re)connect that answered `404`; for the Estimate of the route. */
  private readonly goneState = linkedSignal({ source: this.id, computation: () => false });
  /** The Estimate is gone: "This estimate no longer exists." in place of the content (decision 9). */
  protected readonly notFound = computed(
    () =>
      this.goneState() || (this.estimate.status() === 'error' && isNotFound(this.estimate.error())),
  );
  /**
   * The Estimate on screen when a newer one was heard of: the banner shows while it is still the one shown, so it goes
   * with any answer that replaces it (Refresh, Generate link) and with a failed read.
   */
  private readonly staleState = linkedSignal<string, EstimateResponse | null>({
    source: this.id,
    computation: () => null,
  });
  /** The info banner "This estimate was just updated." with **Refresh**. */
  protected readonly updated = computed(() => {
    const shown = this.current();
    return shown !== undefined && this.staleState() === shown;
  });

  /** What the screen shows, from the answer. */
  protected readonly view = computed(() => {
    const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
    if (!estimate) {
      return null;
    }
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
      name: estimate.customerName,
      address: estimate.address ?? undefined,
      phone: estimate.customerPhone ?? undefined,
    };
    // The totals the server stored, as they are: never worked out again (Design Note 4.3-T2 build, B1).
    const stored: DocumentStoredTotals = {
      subtotal: estimate.subtotal,
      taxName: estimate.taxName ?? undefined,
      taxRate: estimate.taxRate ?? undefined,
      tax: estimate.tax ?? undefined,
      total: estimate.total,
    };
    const link = estimate.link || null;
    return {
      status: estimate.status,
      // While the Job has an Invoice a Pending or Rejected Estimate can't be changed (Story 5.4); the server refuses it too.
      invoiced:
        estimate.hasInvoice &&
        (estimate.status === EstimateStatus.Draft ||
          estimate.status === EstimateStatus.NotApproved),
      look: estimateStatusLook(estimate.status),
      comment:
        estimate.status === EstimateStatus.NotApproved
          ? estimate.customerComment?.trim() || null
          : null,
      company,
      heading,
      customer,
      title: estimate.jobDescription,
      items: estimate.items,
      stored,
      approvedOn: estimate.status === EstimateStatus.Approved ? estimate.approvedOn || null : null,
      link,
      worksUntil: link
        ? worksUntilOf(estimate.linkExpiresAt, this.currentUser?.timeZoneId() ?? undefined)
        : null,
    };
  });

  constructor() {
    if (this.realtime) {
      const realtime = this.realtime;
      liveRefresh<DocumentChangedEvent>({
        events: merge(
          toObservable(this.id).pipe(
            switchMap((id) => (id ? realtime.documentChanges('estimate', id) : EMPTY)),
          ),
          // Making or deleting the Job's Invoice sends only the Invoice's event, yet it locks or unlocks this Estimate.
          realtime
            .jobChanges(this.jobId)
            .pipe(
              filter(
                (event) =>
                  event.kind === 'invoice' &&
                  (event.change === 'Created' || event.change === 'Deleted'),
              ),
            ),
        ),
        catchUp: realtime.catchUp$,
        held: () => this.generatingState() || this.estimate.isLoading(),
        counts: (event) => this.counts(event),
        run: ({ events, catchUp }) => this.applyLive(events, catchUp),
      });
    }
    this.header.setBell(false);
    // Any return target but the Job puts the worded back on a row of its own, and from Estimates & Invoices the tab bar
    // shows More, the list's tab (layout `estimate_from_list`; the shared rule of Design Note 5.5-T2, decision 4).
    const { back, activeTab } = documentBackOf(this.origin, jobUrlOf(this.jobId));
    this.header.setBack(back);
    if (activeTab) {
      this.header.setActiveTab(activeTab);
    }
    effect(() => {
      const estimate = this.notFound() ? undefined : this.current();
      this.header.set(
        estimate ? `Estimate ${estimate.number}` : null,
        estimate?.status === EstimateStatus.Draft && !this.view()?.invoiced
          ? { label: 'Edit', run: () => this.edit(estimate.id) }
          : null,
      );
    });
    this.destroyRef.onDestroy(() => this.header.clear());
  }

  /**
   * **Generate link** and **Try again** of its banner: one request at a time; the answer replaces the screen's
   * Estimate.
   */
  protected async generate(): Promise<void> {
    const estimate = this.estimate.hasValue() ? this.estimate.value() : undefined;
    if (!estimate || this.generatingState()) {
      return;
    }
    this.generatingState.set(true);
    try {
      const answer = await firstValueFrom(this.estimates.generateLink(estimate.id));
      if (this.destroyRef.destroyed) {
        return;
      }
      this.failedState.set(false);
      this.estimate.set(answer);
      // The tapped button is replaced by Copy link: the focus goes there, not to the page.
      afterNextRender(() => this.footer()?.focusCopy(), { injector: this.injector });
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (readsAgainAfterGenerate(error, ApiFieldErrorCode.Estimate_not_draft)) {
        // The Estimate is not what the screen showed, or is gone: it is read again and shown as it is, no banner.
        this.failedState.set(false);
        this.estimate.reload();
        return;
      }
      this.failedState.set(true);
      afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
    } finally {
      this.generatingState.set(false);
    }
  }

  /** **Refresh** of the "just updated" banner: reads the Estimate once; the banner goes when the answer shows. */
  protected refresh(): void {
    if (!this.estimate.isLoading()) {
      this.estimate.reload();
    }
  }

  /**
   * The own-change rule, once the hold has ended: an event counts only for the Estimate on screen (not one shown before
   * in this reused screen), and not when the screen already shows it (that version or above; for `LinkGenerated`, which
   * keeps the version, a link). An Invoice event of the Job counts only when it changes the lock the screen shows.
   */
  private counts(event: DocumentChangedEvent): boolean {
    const shown = this.current();
    if (!shown || this.notFound()) {
      return false;
    }
    if (event.kind === 'invoice') {
      return (
        event.jobId === shown.jobId &&
        (event.change === 'Created'
          ? !shown.hasInvoice
          : event.change === 'Deleted' && shown.hasInvoice)
      );
    }
    if (event.documentId !== shown.id) {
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
    // Only this Estimate's own delete: not the Job's Invoice, not an Estimate shown before in this reused screen.
    if (events.some((event) => this.deletes(event, shown))) {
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
   * After a (re)connect nothing is replayed: the Estimate is read once, quietly (the shown one stays), and the banner
   * shows when the server has a newer one; `404` → the not-found state; any other failure changes nothing.
   */
  private async checkLatest(shown: EstimateResponse): Promise<void> {
    let latest: EstimateResponse;
    try {
      latest = await firstValueFrom(this.estimates.get(shown.id));
    } catch (error) {
      if (!this.destroyRef.destroyed && this.current() === shown && isNotFound(error)) {
        this.goneState.set(true);
      }
      return;
    }
    if (this.destroyRef.destroyed || this.current() !== shown) {
      return;
    }
    // The Invoice made or deleted while away changes the lock with no version of its own (live updates T3).
    if (
      latest.version > shown.version ||
      (latest.link && !shown.link) ||
      latest.hasInvoice !== shown.hasInvoice
    ) {
      this.staleState.set(shown);
    }
  }

  /** `event` deletes the Estimate on screen. */
  private deletes(event: DocumentChangedEvent, shown: EstimateResponse): boolean {
    return event.kind === 'estimate' && event.change === 'Deleted' && event.documentId === shown.id;
  }

  /** The Estimate on screen, or `undefined` while none is. */
  private current(): EstimateResponse | undefined {
    return this.estimate.hasValue() ? this.estimate.value() : undefined;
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
      // The hint and the field appear under the sheet: the focus goes to the field, which selects the whole link, and
      // both are scrolled into view.
      afterNextRender(() => this.linkField()?.focus(), { injector: this.injector });
    }
  }

  /** **Revise** of a Rejected Estimate: the revise form (4.11-T2), with this screen's return target in the state. */
  protected revise(): void {
    const id = this.id();
    if (id) {
      void this.router.navigateByUrl(estimateReviseUrlOf(this.jobId, id), {
        state: returnStateOf(this.origin),
      });
    }
  }

  /** **Edit** in the header: the edit form, with this screen's return target in the state. */
  private edit(id: string): void {
    void this.router.navigateByUrl(estimateEditUrlOf(this.jobId, id), {
      state: returnStateOf(this.origin),
    });
  }
}
