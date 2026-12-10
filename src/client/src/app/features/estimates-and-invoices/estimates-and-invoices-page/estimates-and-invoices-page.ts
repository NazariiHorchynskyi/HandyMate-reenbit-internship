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
import { Observable, distinctUntilChanged, firstValueFrom, map, of, skip, tap } from 'rxjs';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { canAddEstimate } from '../../../shared/estimates/estimate-rules';
import { NEW_ESTIMATE_FROM_LIST_URL } from '../../../shared/estimates/estimate-urls';
import { OverlayHistory } from '../../../shared/history/overlay-history';
import { returnStateOf } from '../../../shared/history/return-target';
import { JobListService } from '../../../shared/jobs/job-list.service';
import { provideVisitNow } from '../../../shared/time/visit-now';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { injectUrlSearch } from '../../../shared/url-search/url-search';
import { DocumentRow, ESTIMATE_LIST, KIND_OF_TAB, LIST_FRESH_MS } from '../document-kinds';
import { DocumentListTab } from '../document-list-tab/document-list-tab';
import {
  DocumentTab,
  DocumentTabs,
  documentTabOf,
  tabParamOf,
} from '../document-tabs/document-tabs';
import { EstimatesListService } from '../estimates-list.service';
import { InvoicesListService } from '../invoices-list.service';

/** The banner of a failed read of the Jobs on Add estimate. */
export const JOBS_LOAD_ERROR_MESSAGE = "Couldn't load your jobs. Check your signal and try again.";

/** The toast of Add invoice until Choose job and the new Invoice form (Story 5.6). */
const ADD_INVOICE_COMING_SOON = 'Coming soon';

/** The message when no Job takes a new Estimate (`ConfirmDialog` in its `closable` look). */
const NO_JOB = {
  heading: 'No jobs without an estimate or an invoice.',
  text: 'Create a new job first.',
  action: 'OK',
} as const;

/** The key of the no-Job message's history entry (`OverlayHistory`). */
const NO_JOB_ENTRY_KEY = 'estimatesNoJob';

/**
 * Estimates & Invoices at `/more/estimates-and-invoices` (Story 4.13, layouts/estimates-list/; the Invoices tab in
 * Story 5.5, layouts/invoices-list/): the shell's header (‹ Back, the title and the bell, as on the other More screens;
 * Design Note 4.14-T1), the tabs Estimates and Invoices, the open tab's list (`DocumentListTab`: the search, the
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
 * new Estimate (`canAddEstimate`). It stays busy until the form has opened (or not), so a second tap is ignored:
 * - none: "No jobs without an estimate or an invoice." / "Create a new job first." with **OK** and ✕; OK, ✕, Esc, the
 *   scrim and the phone's Back close it (it has a history entry, `OverlayHistory`), and the list stays as it was;
 * - at least one: the new Estimate form at `NEW_ESTIMATE_FROM_LIST_URL`, with "‹ Estimates" back to this list and its
 *   search;
 * - a failed read, or a form that does not open (its code did not load): the danger banner above the open tab's list
 *   (in the page, outside the keyed list, so a switch keeps the same element and its alert is not raised again) with
 *   **Try again** (Add estimate again), scrolled to and focused, so it is seen when the list was scrolled down; a read
 *   that works takes it away.
 * The form and the message open only when the open tab has not changed since the tap (any change counts, also away and
 * back, by a tap or by history) and it is Estimates; Try again on Invoices only takes the banner away. A navigation
 * already on its way when the read answers (a tapped card) wins: nothing is shown.
 *
 * The count of the open tab is announced by one visually hidden `role="status"` region of the page, which a switch never
 * re-creates; the open `DocumentListTab` gives its text (`counterChange`), and its visible counter is hidden from screen
 * readers.
 *
 * **Add invoice** shows "Coming soon" until Choose job and the new Invoice form (Story 5.6).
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
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly jobsBanner = viewChild('jobsBanner', { read: ElementRef<HTMLElement> });

  protected readonly jobsErrorText = JOBS_LOAD_ERROR_MESSAGE;
  protected readonly noJobText = NO_JOB;
  /** Add estimate is reading the Jobs or opening the form: a second tap is ignored, and Try again is busy. */
  protected readonly checking = signal(false);
  /** The last read of the Jobs failed: the banner above the search. */
  protected readonly jobsFailed = signal(false);
  /** No Job takes a new Estimate: the message is open. */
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

  /** What each tab calls when it is shown and on its Try again: the kept rows while fresh, else a read. */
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
   * estimate compares it before and after its read. Not a signal: nothing is drawn from it.
   */
  private tabChanges = 0;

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
   * The rows `tab` kept when they are younger than `LIST_FRESH_MS`, at once (no skeleton, no request); else `read`,
   * whose rows are kept with the time. A failed or dropped read keeps nothing, so the next call reads.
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
      return read().pipe(tap((rows) => this.kept.set(tab, { rows, at: Date.now() })));
    };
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
    // The header is the shell's default: no worded back and the bell (Design Note 4.14-T1).
    this.destroyRef.onDestroy(() => this.header.clear());
    // The first value is the tab the page opened on, not a change.
    this.tab$.pipe(skip(1), takeUntilDestroyed()).subscribe(() => this.tabChanges++);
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
    });
  }

  /** **Add invoice**: "Coming soon" until Story 5.6, in every state of the tab. */
  protected addInvoice(): void {
    this.toast.show(ADD_INVOICE_COMING_SOON, { icon: false });
  }

  /**
   * **Add estimate**, and Try again of its banner (on either tab): reads the Jobs, then opens the form, shows the no-Job
   * message or the banner (see the class comment). The form or the message opens only when the tab has not changed
   * since the tap (not even away and back) and it is Estimates.
   */
  protected async addEstimate(): Promise<void> {
    if (this.checking()) {
      return;
    }
    this.checking.set(true);
    try {
      await this.checkJobsAndOpen(this.tabChanges);
    } finally {
      if (!this.destroyRef.destroyed) {
        this.checking.set(false);
      }
    }
  }

  private async checkJobsAndOpen(tabChangesAtStart: number): Promise<void> {
    let canAdd: boolean;
    try {
      const list = await firstValueFrom(this.jobList.list());
      // The Jobs list has no `hasInvoice` until 5.6: a Job with an Invoice is refused on Save (`job.invoiced`).
      canAdd = list.items.some((job) => canAddEstimate(job.status, job.hasEstimate, false));
    } catch {
      // On the tab that is open now, also after a switch.
      if (this.canStillShow()) {
        this.showJobsFailed();
      }
      return;
    }
    if (!this.canStillShow()) {
      return;
    }
    // A read that works takes the banner away on either tab.
    this.jobsFailed.set(false);
    // Started on Invoices (Try again of the banner), or the tab changed meanwhile (also away and back): nothing more.
    if (this.tabChanges !== tabChangesAtStart || this.tab() !== 'estimates') {
      return;
    }
    // A search text still waiting for the URL goes into this entry first (no navigation of its own), so "‹ Estimates"
    // and the message's history entry keep it.
    this.urlSearch.writePending();
    if (!canAdd) {
      this.noJob.set(true);
      this.history.enter();
      return;
    }
    try {
      await this.router.navigateByUrl(NEW_ESTIMATE_FROM_LIST_URL, {
        state: returnStateOf({
          label: ESTIMATE_LIST.returnLabel,
          url: this.listUrlOf('estimates'),
        }),
      });
    } catch {
      // The form did not open (its code did not load): the banner, as for a failed read.
      if (this.canStillShow()) {
        this.showJobsFailed();
      }
    }
  }

  /** The screen is still here and no navigation is on its way (a tapped card): what Add estimate found can show. */
  private canStillShow(): boolean {
    return !this.destroyRef.destroyed && !this.router.currentNavigation();
  }

  /** OK, ✕, Esc or the scrim of the no-Job message: the list stays as it was, and the message's entry goes. */
  protected closeNoJob(): void {
    this.noJob.set(false);
    this.history.leave();
  }

  /** The banner shows (again) at the top of the tab, scrolled to and focused, as it is far from Add estimate. */
  private showJobsFailed(): void {
    this.jobsFailed.set(true);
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
