import { DOCUMENT, Location } from '@angular/common';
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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Observable,
  defer,
  distinctUntilChanged,
  finalize,
  firstValueFrom,
  fromEvent,
  map,
  of,
  skip,
  tap,
} from 'rxjs';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { jobsToChoose } from '../../../shared/documents/job-choice';
import {
  NEW_ESTIMATE_FROM_LIST_URL,
  NEW_INVOICE_FROM_LIST_URL,
} from '../../../shared/estimates/estimate-urls';
import { openingStateOf } from '../../../shared/history/opening-state';
import { OverlayHistory } from '../../../shared/history/overlay-history';
import { returnStateOf } from '../../../shared/history/return-target';
import { JobListService } from '../../../shared/jobs/job-list.service';
import {
  FROM_NOTIFICATIONS_STATE,
  isFromNotifications,
} from '../../../shared/notifications/notifications-origin';
import { LiveBatch, liveRefresh } from '../../../shared/realtime/live-refresh';
import {
  CustomerDocumentKind,
  DocumentChangedEvent,
} from '../../../shared/realtime/realtime-contract';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import { provideVisitNow } from '../../../shared/time/visit-now';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { injectUrlSearch } from '../../../shared/url-search/url-search';
import {
  DocumentRow,
  ESTIMATE_LIST,
  INVOICE_LIST,
  KIND_OF_TAB,
  LIST_FRESH_MS,
} from '../document-kinds';
import { DocumentListTab } from '../document-list-tab/document-list-tab';
import {
  DocumentTab,
  DocumentTabs,
  TabNews,
  documentTabOf,
  tabParamOf,
} from '../document-tabs/document-tabs';
import { EstimatesListService } from '../estimates-list.service';
import { InvoicesListService } from '../invoices-list.service';
import { TabNewsService } from '../tab-news.service';

/** The banner of a failed read of the Jobs on Add estimate or Add invoice. */
export const JOBS_LOAD_ERROR_MESSAGE = "Couldn't load your jobs. Check your signal and try again.";

/** The Add that checks the Jobs and opens its form: the one a failed check is remembered for (`failedAdd`). */
type AddKind = 'estimate' | 'invoice';

/** What each Add does after its check: the form it opens and the tab it belongs to. */
const ADDS: Readonly<
  Record<
    AddKind,
    {
      readonly formUrl: string;
      readonly tab: DocumentTab;
      readonly returnLabel: string;
    }
  >
> = {
  estimate: {
    formUrl: NEW_ESTIMATE_FROM_LIST_URL,
    tab: 'estimates',
    returnLabel: ESTIMATE_LIST.returnLabel,
  },
  invoice: {
    formUrl: NEW_INVOICE_FROM_LIST_URL,
    tab: 'invoices',
    returnLabel: INVOICE_LIST.returnLabel,
  },
};

/** The message when no Job takes a new Estimate or Invoice (`ConfirmDialog` in its `closable` look). */
const NO_JOB = {
  heading: 'No jobs without an estimate or an invoice.',
  text: 'Create a new job first.',
  action: 'OK',
} as const;

/** The tab that lists each kind of a live `DocumentChanged` (live updates T3). */
const TAB_OF_KIND: Readonly<Record<CustomerDocumentKind, DocumentTab>> = {
  estimate: 'estimates',
  invoice: 'invoices',
};

/** The key of the no-Job message's history entry (`OverlayHistory`). */
const NO_JOB_ENTRY_KEY = 'estimatesNoJob';

/**
 * Estimates & Invoices at `/more/estimates-and-invoices` (Story 4.13, layouts/estimates-list/; the Invoices tab in
 * Story 5.5, layouts/invoices-list/): the shell's header (‹ More and the title, no bell, as on the other screens below More;
 * Design Note 4.14-T1, 6.7-T2), the tabs Estimates and Invoices, the open tab's list (`DocumentListTab`: the search, the
 * counter, the documents grouped by day), and Add estimate or Add invoice pinned at the bottom.
 *
 * The open tab is created when it is shown and reads its list then (`GET /api/estimates` or `GET /api/invoices`). The
 * page keeps the rows each tab read for `LIST_FRESH_MS`: a switch back within that time shows them at once with no
 * request, a later one reads again, and a new visit to the screen always reads. A tab waits `LIST_READ_TIMEOUT_MS` for
 * its read (`DocumentListTab`). The tab and the search live in the URL as
 * `?tab=` and `?q=` (as the Jobs tab), one search for both tabs, so ← Back from a document brings the screen back as it
 * was. A card opens the document's screen of its Job with "‹ Estimates" or "‹ Invoices" back to this list, its tab and
 * its search.
 *
 * **Add estimate** (Design Note 4.14-T1, data flow 1) reads `GET /api/jobs` on each tap and keeps the Jobs that take a
 * new Estimate (`canAddEstimate`); **Add invoice** (Design Note 5.6-T1) does the same with `canAddInvoice` and the new
 * Invoice form at `NEW_INVOICE_FROM_LIST_URL`, with "‹ Invoices" back to this list, its tab and its search. Both share
 * one check (`checkJobsAndOpen`). It stays busy until the form has opened (or not), so a second tap on either Add is
 * ignored:
 * - none: "No jobs without an estimate or an invoice." / "Create a new job first." with **OK** and ✕; OK, ✕, Esc, the
 *   scrim and the phone's Back close it (it has a history entry, `OverlayHistory`), and the list stays as it was;
 * - at least one: the new Estimate or Invoice form, with "‹ Estimates" or "‹ Invoices" back to this list and its
 *   search;
 * - a failed read, or a form that does not open (its code did not load): the danger banner above the open tab's list
 *   (in the page, outside the keyed list, so a switch keeps the same element and its alert is not raised again) with
 *   **Try again** (the Add that failed, again: `failedAdd`), scrolled to and focused, so it is seen when the list was
 *   scrolled down; a read that works takes it away.
 * The form and the message open only when the open tab has not changed since the tap (any change counts, also away and
 * back, by a tap or by history) and it is the tab of the Add that is run; Try again on the other tab only takes the
 * banner away. A navigation already on its way when the read answers (a tapped card) wins: nothing is shown.
 *
 * **The dots on the tabs** (Story 6.7, Design Note 6.7-T2): the page reads `GET /api/estimates-and-invoices/news` once
 * when it opens and shows a red dot on each tab with news. Each time a tab's list is read from the server and answers
 * with its rows (when the tab is shown, on its Try again, also after a switch by history), it sends
 * `POST …/{tab}/seen` and takes that tab's dot away at once, without waiting for the answer; the dot does not come back
 * until the page opens again. A list that is still loading or failed sends nothing and keeps the dot, so an answer the
 * Provider has not seen stays new; the kept rows of a switch back within `LIST_FRESH_MS` send nothing either, as an
 * answer that came after they were read is not in them (6.7-T2 PR review). A failed `news` or `seen` shows nothing.
 *
 * **Live updates** (Design Note live updates T2, decision D2): a `NotificationCreated` gives its `tab` the dot at once,
 * also the tab that is open (the tab leaves `shown`), and drops that tab's kept rows, so the next show reads its list
 * again. The rows on the screen stay (live lists are not part of it), and **no `seen` is sent on an event**: the dot is
 * the only sign that the list is old, and it goes as before when the list is read again (Try again, a switch, a new
 * visit). Each time the hub connects the page reads `news` once more, as nothing is replayed; a tab with news then
 * gets its dot and loses its kept rows in the same way.
 *
 * **Live lists** (Design Note live updates T3, decisions 1 and 3): a `DocumentChanged` of the open tab's kind, gathered
 * for 300 ms (`liveRefresh`), re-reads that tab quietly, with no skeleton, and that read sends `seen` and takes the dot
 * away as any read that shows rows; one of the other kind only drops that tab's kept rows; each (re)connect re-reads
 * the open tab quietly once (see `refreshLive`); in a hidden app all of it waits until the app is visible again, so
 * no `seen` takes away a dot nobody saw. With no connection nothing of this runs. Opened from Notifications
 * (the router state `{ from: 'notifications' }`), the back is "‹ More" to `/more` (`alwaysUrl`), never back through the
 * history to a Notifications entry that is no longer there; otherwise it is the shell's own.
 *
 * The count of the open tab is announced by one visually hidden `role="status"` region of the page, which a switch never
 * re-creates; the open `DocumentListTab` gives its text (`counterChange`), and its visible counter is hidden from screen
 * readers.
 */
@Component({
  selector: 'app-estimates-and-invoices-page',
  imports: [Banner, ConfirmDialog, DocumentListTab, DocumentTabs, StickyActionBar],
  providers: [provideVisitNow()],
  templateUrl: './estimates-and-invoices-page.html',
  styleUrl: './estimates-and-invoices-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatesAndInvoicesPage {
  private readonly estimatesList = inject(EstimatesListService);
  private readonly invoicesList = inject(InvoicesListService);
  private readonly jobList = inject(JobListService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly tabNews = inject(TabNewsService);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  /**
   * The app is visible. The hub stays connected 30 s after the app is hidden: a quiet read then would send `seen` and
   * take away a dot nobody saw, so the live batch waits for the app to be visible again (live updates T3).
   */
  private readonly visible = toSignal(
    fromEvent(this.document, 'visibilitychange').pipe(map(() => this.isVisible())),
    { initialValue: this.isVisible() },
  );
  private readonly jobsBanner = viewChild('jobsBanner', { read: ElementRef<HTMLElement> });
  /** The open tab's list, for its quiet read on a live update (T3). */
  private readonly listTab = viewChild(DocumentListTab);

  protected readonly jobsErrorText = JOBS_LOAD_ERROR_MESSAGE;
  protected readonly noJobText = NO_JOB;
  /** Add estimate or Add invoice is reading the Jobs or opening the form: a second tap is ignored, and Try again is busy. */
  protected readonly checking = signal(false);
  /** The Add whose last check failed: the banner above the search, and the Add Try again runs; none while it works. */
  protected readonly failedAdd = signal<AddKind | null>(null);
  /** No Job takes a new Estimate or Invoice: the message is open. */
  protected readonly noJob = signal(false);

  /** The no-Job message's history entry, so the phone's Back closes it as on every other dialog. */
  private readonly history = new OverlayHistory({
    key: NO_JOB_ENTRY_KEY,
    isOpen: () => this.noJob(),
    onBack: () => this.noJob.set(false),
    onAway: () => this.noJob.set(false),
  });

  /**
   * The last rows each tab read and when (`Date.now()`), on this page only: a new visit starts with none. Not a signal:
   * nothing is drawn from it; the tab shows what its `load` answers.
   */
  private readonly kept = new Map<
    DocumentTab,
    { readonly rows: readonly DocumentRow[]; readonly at: number }
  >();

  /**
   * What each tab calls when it is shown and on its Try again: the kept rows while fresh, else a read, whose rows mark
   * the tab seen.
   */
  private readonly loads: Readonly<Record<DocumentTab, () => Observable<readonly DocumentRow[]>>> =
    {
      estimates: this.keptOrRead('estimates', () =>
        this.estimatesList.list().pipe(map((list) => list.items)),
      ),
      invoices: this.keptOrRead('invoices', () =>
        this.invoicesList.list().pipe(map((list) => list.items)),
      ),
    };

  /** The open tab: `?tab=`, Estimates when there is none. */
  private readonly tab$ = this.route.queryParamMap.pipe(
    map((params) => documentTabOf(params.get('tab'))),
    distinctUntilChanged(),
  );
  protected readonly tab = toSignal(this.tab$, {
    initialValue: documentTabOf(this.route.snapshot.queryParamMap.get('tab')),
  });

  /**
   * How many times the open tab changed on this page, by a tap or by history (Back or Forward changing `?tab=`). Add
   * estimate and Add invoice compare it before and after their read. Not a signal: nothing is drawn from it.
   */
  private tabChanges = 0;

  /**
   * How many answers came on each tab (an event, or news after a gap) since the page opened: a read that began before
   * one keeps nothing and marks nothing seen, as its rows may not hold that answer. Not a signal: nothing is drawn from it.
   */
  private readonly answers: Record<DocumentTab, number> = { estimates: 0, invoices: 0 };

  /**
   * The list reads and `seen` calls of each tab: how many are on their way, and how many times one began or ended. News
   * read meanwhile may be older than the rows on the screen (`readNews`). Not signals: nothing is drawn from them.
   */
  private readonly onTheWay: Record<DocumentTab, number> = { estimates: 0, invoices: 0 };
  private readonly changes: Record<DocumentTab, number> = { estimates: 0, invoices: 0 };
  /** News is read again when the last of those calls ends. */
  private newsAfterCalls = false;

  /** What `GET …/news` said; no dots until it answers, and none when it failed. */
  private readonly news = signal<TabNews>({ estimates: false, invoices: false });
  /** The tabs whose list was shown since the page opened: a tab's dot is gone for good, until the page opens again. */
  private readonly shown = signal<ReadonlySet<DocumentTab>>(new Set());
  /** The tabs that show a red dot: those with news that have not been shown yet. */
  protected readonly dots = computed<TabNews>(() => ({
    estimates: this.news().estimates && !this.shown().has('estimates'),
    invoices: this.news().invoices && !this.shown().has('invoices'),
  }));

  /** The open tab's counter text, for the page's one `role="status"` region (empty while loading and on error). */
  protected readonly counterText = signal('');

  /**
   * The list of the open tab, as a one-item list so the template renders one `DocumentListTab` keyed on the tab: a
   * switch makes a new one, which calls its `load` (the kept rows while fresh, else a read).
   */
  protected readonly openList = computed(() => {
    const tab = this.tab();
    return [{ tab, kind: KIND_OF_TAB[tab], load: this.loads[tab] }] as const;
  });

  /**
   * Opened by "See all estimates & invoices" on Notifications (the router state `{ from: 'notifications' }`): its
   * "‹ More" always opens /more. The page's own URL writes (a tab, the search) keep that state in the entry, so the
   * page opened again on it (Back from a card, a reload) still knows.
   */
  private readonly fromNotifications = isFromNotifications(
    openingStateOf(this.router, inject(Location)),
  );

  /** The search text, kept in the URL as `?q=` (the shared helper has the timing), one for both tabs. */
  private readonly urlSearch = injectUrlSearch();
  protected readonly text = this.urlSearch.text;
  protected readonly search = this.urlSearch.search;

  /**
   * Where "‹ Estimates" or "‹ Invoices" of an opened document returns to: this list with the current search, and
   * `tab=invoices` on the Invoices tab.
   */
  protected readonly returnUrl = computed(() => this.listUrlOf(this.tab()));

  /**
   * The rows `tab` kept when they are younger than `LIST_FRESH_MS`, at once (no skeleton, no request, no `seen`); else
   * `read`, whose rows are kept with the time and mark the tab seen (`markSeen`). A failed or dropped read keeps
   * nothing and marks nothing, so the next call reads; so does a read during which a new answer came on the tab (its
   * rows still show, and the dot stays).
   */
  private keptOrRead(
    tab: DocumentTab,
    read: () => Observable<readonly DocumentRow[]>,
  ): () => Observable<readonly DocumentRow[]> {
    return () => {
      const kept = this.kept.get(tab);
      const age = kept ? Date.now() - kept.at : -1;
      // A clock set back (a negative age) never makes rows fresh.
      if (kept && age >= 0 && age < LIST_FRESH_MS) {
        return of(kept.rows);
      }
      return defer(() => {
        const answersAtStart = this.answers[tab];
        this.callBegan(tab);
        return read().pipe(
          tap((rows) => {
            if (this.answers[tab] !== answersAtStart) {
              return;
            }
            this.kept.set(tab, { rows, at: Date.now() });
            this.markSeen(tab);
          }),
          finalize(() => this.callEnded(tab)),
        );
      });
    };
  }

  private callBegan(tab: DocumentTab): void {
    this.onTheWay[tab]++;
    this.changes[tab]++;
  }

  private callEnded(tab: DocumentTab): void {
    this.onTheWay[tab]--;
    this.changes[tab]++;
    if (this.newsAfterCalls && this.noCalls() && !this.destroyRef.destroyed) {
      this.newsAfterCalls = false;
      void this.readNews({ afterGap: true });
    }
  }

  private noCalls(): boolean {
    return this.onTheWay.estimates === 0 && this.onTheWay.invoices === 0;
  }

  /** This list on `tab` with the current search (Estimates has no `tab`). */
  private listUrlOf(tab: DocumentTab): string {
    return this.router
      .createUrlTree([], {
        relativeTo: this.route,
        queryParams: {
          q: this.search() || null,
          tab: tabParamOf(tab),
        },
      })
      .toString();
  }

  constructor() {
    // The header is the shell's default: the tab's "‹ More" (BUG-019), with no bell (a screen below a tab, Design Note
    // 6.7-T2); from Notifications, "‹ More" always opens /more.
    if (this.fromNotifications) {
      this.header.setBack({ label: 'More', url: '/more', alwaysUrl: true });
    }
    this.destroyRef.onDestroy(() => this.header.clear());
    // The first value is the tab the page opened on, not a change.
    this.tab$.pipe(skip(1), takeUntilDestroyed()).subscribe(() => this.tabChanges++);
    this.realtime?.notifications$
      .pipe(takeUntilDestroyed())
      .subscribe((event) => this.newAnswerOn(event.tab));
    this.realtime?.catchUp$
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.readNews({ afterGap: true }));
    if (this.realtime) {
      liveRefresh({
        events: this.realtime.documentChanges$,
        catchUp: this.realtime.catchUp$,
        held: () => !this.visible(),
        run: (batch) => this.refreshLive(batch),
      });
    }
    void this.readNews({ afterGap: false });
  }

  /**
   * Live updates T3 (decisions 1 and 3), once per gathered batch: an event of another tab's kind drops that tab's kept
   * rows, so a switch to it reads it fresh, with no request now; an event of the open tab's kind, or a (re)connect,
   * re-reads the open tab quietly (`DocumentListTab.refresh`: the rows stay until the new ones come, the search, the
   * groups and the scroll stay). That read goes through the tab's `load`, so it counts as a read: its rows mark the tab
   * seen and take its dot away, as Try again does. A (re)connect also drops the other tab's kept rows, as nothing is
   * replayed. A failed quiet read leaves the rows and says nothing. An open message or banner is never closed by it.
   */
  private isVisible(): boolean {
    return this.document.visibilityState === 'visible';
  }

  private async refreshLive({ events, catchUp }: LiveBatch<DocumentChangedEvent>): Promise<void> {
    const open = this.tab();
    const changed = new Set<DocumentTab>(
      catchUp ? ['estimates', 'invoices'] : events.map((event) => TAB_OF_KIND[event.kind]),
    );
    for (const tab of changed) {
      this.kept.delete(tab);
    }
    if (changed.has(open)) {
      await this.listTab()?.refresh();
    }
  }

  /**
   * `GET …/news`: once when the page opens, and again each time the hub connects (`afterGap`), when a tab with news is
   * new again, as for an event. If that tab's list was read or marked seen meanwhile, the news may be older than the rows
   * on the screen, so it is read once more after those calls. A failed read leaves the dots as they were and says nothing.
   */
  private async readNews({ afterGap }: { readonly afterGap: boolean }): Promise<void> {
    const changesAtStart = { ...this.changes };
    try {
      const news = await firstValueFrom(this.tabNews.news());
      if (this.destroyRef.destroyed) {
        return;
      }
      if (!afterGap) {
        // A dot an event gave while this read was on its way stays.
        this.news.update((dots) => ({
          estimates: dots.estimates || news.estimates === true,
          invoices: dots.invoices || news.invoices === true,
        }));
        return;
      }
      let again = false;
      for (const tab of ['estimates', 'invoices'] as const) {
        if (news[tab] !== true) {
          continue;
        }
        if (this.onTheWay[tab] > 0 || this.changes[tab] !== changesAtStart[tab]) {
          again = true;
        } else {
          this.newAnswerOn(tab);
        }
      }
      if (again && this.noCalls()) {
        void this.readNews({ afterGap: true });
      } else if (again) {
        this.newsAfterCalls = true;
      }
    } catch {
      // No dots: they are a hint, and must not get in the way of the list.
    }
  }

  /**
   * A Customer answered on `tab` (an event, or news after a gap): its dot shows, also on the open tab, and its kept rows
   * go, so its next show reads the list. The rows on the screen stay, and no `seen` is sent.
   */
  private newAnswerOn(tab: DocumentTab): void {
    this.answers[tab]++;
    this.news.update((news) => ({ ...news, [tab]: true }));
    this.shown.update((shown) => {
      const next = new Set(shown);
      next.delete(tab);
      return next;
    });
    this.kept.delete(tab);
  }

  /** `tab` showed the rows it read: its dot goes at once, and `POST …/seen` follows; a failed one is ignored. */
  private markSeen(tab: DocumentTab): void {
    this.shown.update((shown) => new Set(shown).add(tab));
    this.callBegan(tab);
    firstValueFrom(this.tabNews.markSeen(tab))
      .catch(() => undefined)
      .finally(() => this.callEnded(tab));
  }

  protected onSearch(value: string): void {
    this.urlSearch.type(value);
  }

  /** A card is tapped: a text still waiting for the URL goes into the current entry now, so ← Back finds it. */
  protected writePendingSearch(): void {
    this.urlSearch.writePending();
  }

  /** A tab is chosen: `tab` and the search go into the URL together, replacing the entry (Estimates has no `tab`). */
  protected selectTab(tab: DocumentTab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...this.urlSearch.take(), tab: tabParamOf(tab) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      state: this.fromNotifications ? { ...FROM_NOTIFICATIONS_STATE } : undefined,
    });
  }

  /** **Add invoice**: the check of the Jobs for a new Invoice, then the form, the no-Job message or the banner. */
  protected addInvoice(): Promise<void> {
    return this.add('invoice');
  }

  /** **Add estimate**: the check of the Jobs for a new Estimate, then the form, the no-Job message or the banner. */
  protected addEstimate(): Promise<void> {
    return this.add('estimate');
  }

  /** Try again of the banner: the Add that failed, again (an Add estimate when none is remembered). */
  protected retryAdd(): Promise<void> {
    return this.add(this.failedAdd() ?? 'estimate');
  }

  /**
   * Reads the Jobs, then opens the form, shows the no-Job message or the banner (see the class comment). The form or the
   * message opens only when the tab has not changed since the tap (not even away and back) and it is the tab of this
   * Add; a second tap, on either Add, is ignored while the check runs.
   */
  private async add(add: AddKind): Promise<void> {
    if (this.checking()) {
      return;
    }
    this.checking.set(true);
    try {
      await this.checkJobsAndOpen(add, this.tabChanges);
    } finally {
      if (!this.destroyRef.destroyed) {
        this.checking.set(false);
      }
    }
  }

  private async checkJobsAndOpen(add: AddKind, tabChangesAtStart: number): Promise<void> {
    const { formUrl, tab, returnLabel } = ADDS[add];
    let canAdd: boolean;
    try {
      const list = await firstValueFrom(this.jobList.list());
      // The same rule as Choose job's list, so the Add and the sheet cannot drift apart.
      canAdd = jobsToChoose(list.items, add).length > 0;
    } catch {
      // On the tab that is open now, also after a switch.
      if (this.canStillShow()) {
        this.showJobsFailed(add);
      }
      return;
    }
    if (!this.canStillShow()) {
      return;
    }
    // A read that works takes the banner away on either tab.
    this.failedAdd.set(null);
    // Started on the other tab (Try again of the banner), or the tab changed meanwhile (also away and back): nothing more.
    if (this.tabChanges !== tabChangesAtStart || this.tab() !== tab) {
      return;
    }
    // A search text still waiting for the URL goes into this entry first (no navigation of its own), so "‹ Estimates"
    // or "‹ Invoices" and the message's history entry keep it.
    this.urlSearch.writePending();
    if (!canAdd) {
      this.noJob.set(true);
      this.history.enter();
      return;
    }
    try {
      await this.router.navigateByUrl(formUrl, {
        state: returnStateOf({ label: returnLabel, url: this.listUrlOf(tab) }),
      });
    } catch {
      // The form did not open (its code did not load): the banner, as for a failed read.
      if (this.canStillShow()) {
        this.showJobsFailed(add);
      }
    }
  }

  /** The screen is still here and no navigation is on its way (a tapped card): what the Add found can show. */
  private canStillShow(): boolean {
    return !this.destroyRef.destroyed && !this.router.currentNavigation();
  }

  /** OK, ✕, Esc or the scrim of the no-Job message: the list stays as it was, and the message's entry goes. */
  protected closeNoJob(): void {
    this.noJob.set(false);
    this.history.leave();
  }

  /** The banner shows (again) at the top of the tab, scrolled to and focused, as it is far from the Add button. */
  private showJobsFailed(add: AddKind): void {
    this.failedAdd.set(add);
    afterNextRender(
      () => {
        const banner = this.jobsBanner()?.nativeElement;
        banner?.focus({ preventScroll: true });
        banner?.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }
}
