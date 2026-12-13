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
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, firstValueFrom, map } from 'rxjs';
import { EstimateListItemResponse } from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { counterText } from '../../../shared/customers/customer-search';
import { canAddEstimate } from '../../../shared/estimates/estimate-rules';
import { NEW_ESTIMATE_FROM_LIST_URL } from '../../../shared/estimates/estimate-urls';
import { OverlayHistory } from '../../../shared/history/overlay-history';
import { returnStateOf } from '../../../shared/history/return-target';
import { JobListService } from '../../../shared/jobs/job-list.service';
import { VISIT_NOW, provideVisitNow } from '../../../shared/time/visit-now';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { injectUrlSearch } from '../../../shared/url-search/url-search';
import { DocumentTab, DocumentTabs, documentTabOf } from '../document-tabs/document-tabs';
import { EstimateCard } from '../estimate-card/estimate-card';
import { ESTIMATE_NOUN, groupEstimates, searchEstimates } from '../estimate-groups';
import { EstimatesListService } from '../estimates-list.service';
import { SearchField } from '../../../shared/ui/search-field/search-field';

/** The banner of a failed read of the Jobs on Add estimate. */
export const JOBS_LOAD_ERROR_MESSAGE = "Couldn't load your jobs. Check your signal and try again.";

/** The message when no Job takes a new Estimate (`ConfirmDialog` in its `closable` look). */
const NO_JOB = {
  heading: 'No jobs without an estimate or an invoice.',
  text: 'Create a new job first.',
  action: 'OK',
} as const;

/** The key of the no-Job message's history entry (`OverlayHistory`). */
const NO_JOB_ENTRY_KEY = 'estimatesNoJob';

/**
 * Estimates & Invoices at `/more/estimates-and-invoices` (Story 4.13, layouts/estimates-list/): the shell's header (‹
 * Back, the title and the bell, as on the other More screens; Design Note 4.14-T1), the tabs Estimates and Invoices,
 * the search, the counter, the Estimates grouped by day, and Add estimate pinned at the bottom.
 *
 * The Estimates are read on every visit (`GET /api/estimates`) with a plain subscription, not an `rxResource`: a
 * resource keeps the app "unstable" while it loads, and the More test that opens this screen with no server behind it
 * waits for stability (as My Items). They are searched and grouped in the browser by the
 * Provider's date (`VISIT_NOW`). The tab and the search live in the URL as `?tab=` and `?q=` (as the Jobs tab), so
 * ← Back from an Estimate brings the screen back as it was. A card opens the Estimate screen of its Job with
 * "‹ Estimates" back to this list and its search. The Invoices tab only says "No invoices yet." until Epic 5.
 *
 * **Add estimate** (Design Note 4.14-T1, data flow 1) reads `GET /api/jobs` on each tap and keeps the Jobs that take a
 * new Estimate (`canAddEstimate`). It stays busy until the form has opened (or not), so a second tap is ignored:
 * - none: "No jobs without an estimate or an invoice." / "Create a new job first." with **OK** and ✕; OK, ✕, Esc, the
 *   scrim and the phone's Back close it (it has a history entry, `OverlayHistory`), and the list stays as it was;
 * - at least one: the new Estimate form at `NEW_ESTIMATE_FROM_LIST_URL`, with "‹ Estimates" back to this list and its
 *   search;
 * - a failed read, or a form that does not open (its code did not load): the danger banner above the search with
 *   **Try again** (Add estimate again), scrolled to and focused, so it is seen when the list was scrolled down; a read
 *   that works takes it away.
 * A navigation already on its way when the read answers (a tapped card) wins: nothing is shown.
 */
@Component({
  selector: 'app-estimates-and-invoices-page',
  imports: [
    Banner,
    ConfirmDialog,
    DocumentTabs,
    EstimateCard,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Skeleton,
    StickyActionBar,
  ],
  providers: [provideVisitNow()],
  templateUrl: './estimates-and-invoices-page.html',
  styleUrl: './estimates-and-invoices-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimatesAndInvoicesPage {
  private readonly service = inject(EstimatesListService);
  private readonly jobList = inject(JobListService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly now = inject(VISIT_NOW);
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

  protected readonly skeletonCards = [1, 2, 3];

  /** The read of the Estimates: on its way, failed, or its rows. */
  private readonly read = signal<
    | { readonly kind: 'loading' | 'error' }
    | { readonly kind: 'loaded'; readonly items: readonly EstimateListItemResponse[] }
  >({ kind: 'loading' });
  private subscription: Subscription | undefined;

  /** The open tab: `?tab=`, Estimates when there is none. */
  protected readonly tab = toSignal(
    this.route.queryParamMap.pipe(map((params) => documentTabOf(params.get('tab')))),
    { initialValue: documentTabOf(this.route.snapshot.queryParamMap.get('tab')) },
  );

  /** The search text, kept in the URL as `?q=` (the shared helper has the timing). */
  private readonly urlSearch = injectUrlSearch();
  protected readonly text = this.urlSearch.text;
  protected readonly search = this.urlSearch.search;

  private readonly items = computed(() => {
    const read = this.read();
    return read.kind === 'loaded' ? read.items : [];
  });
  private readonly found = computed(() => searchEstimates(this.items(), this.text()));

  /** The groups by the created day, counted from the Provider's date, never the phone's. */
  protected readonly groups = computed(() => groupEstimates(this.found(), this.now().date));

  protected readonly state = computed<ScreenLoadState>(() => {
    const kind = this.read().kind;
    if (kind !== 'loaded') {
      return kind;
    }
    return this.found().length === 0 ? 'empty' : 'content';
  });

  /** "6 estimates", or "1 estimate found" while searching; "0 estimates" when there is none at all. */
  protected readonly counter = computed(() =>
    this.items().length === 0
      ? counterText(0, false, ESTIMATE_NOUN, ESTIMATE_NOUN)
      : counterText(this.found().length, this.search() !== '', ESTIMATE_NOUN, ESTIMATE_NOUN),
  );

  /** The empty state, with no icon: no Estimates at all, else no match for the search (no hint under it). */
  protected readonly empty = computed(() =>
    this.items().length === 0
      ? { title: 'No estimates yet.', text: 'Tap Add estimate to create one.' }
      : { title: `No estimates found for '${this.search()}'.`, text: '' },
  );

  /** Where "‹ Estimates" of an opened Estimate returns to: this list with the current search. */
  protected readonly returnUrl = computed(() =>
    this.router
      .createUrlTree([], { relativeTo: this.route, queryParams: { q: this.search() || null } })
      .toString(),
  );

  constructor() {
    // The header is the shell's default: the tab's "‹ More" (BUG-019) and the bell (Design Note 4.14-T1).
    this.destroyRef.onDestroy(() => {
      this.subscription?.unsubscribe();
      this.header.clear();
    });
    this.load();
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
      queryParams: { ...this.urlSearch.take(), tab: tab === 'estimates' ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /**
   * **Add estimate**, and Try again of its banner: reads the Jobs, then opens the form, shows the no-Job message or the
   * banner (see the class comment).
   */
  protected async addEstimate(): Promise<void> {
    if (this.checking()) {
      return;
    }
    this.checking.set(true);
    try {
      await this.checkJobsAndOpen();
    } finally {
      if (!this.destroyRef.destroyed) {
        this.checking.set(false);
      }
    }
  }

  private async checkJobsAndOpen(): Promise<void> {
    let canAdd: boolean;
    try {
      const list = await firstValueFrom(this.jobList.list());
      // The Jobs list has no `hasInvoice` until 5.6: a Job with an Invoice is refused on Save (`job.invoiced`).
      canAdd = list.items.some((job) => canAddEstimate(job.status, job.hasEstimate, false));
    } catch {
      if (this.canStillShow()) {
        this.showJobsFailed();
      }
      return;
    }
    if (!this.canStillShow()) {
      return;
    }
    this.jobsFailed.set(false);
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
        state: returnStateOf({ label: 'Estimates', url: this.returnUrl() }),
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

  protected reload(): void {
    this.load();
  }

  private load(): void {
    this.subscription?.unsubscribe();
    this.read.set({ kind: 'loading' });
    this.subscription = this.service.list().subscribe({
      next: (list) => this.read.set({ kind: 'loaded', items: list.items }),
      error: () => this.read.set({ kind: 'error' }),
    });
  }
}
