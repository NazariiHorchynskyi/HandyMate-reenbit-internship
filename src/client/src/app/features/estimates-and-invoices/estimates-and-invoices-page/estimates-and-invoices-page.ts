import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, map } from 'rxjs';
import { EstimateListItemResponse } from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { counterText } from '../../../shared/customers/customer-search';
import { VISIT_NOW, provideVisitNow } from '../../../shared/time/visit-now';
import { Icon } from '../../../shared/ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { injectUrlSearch } from '../../../shared/url-search/url-search';
import { DocumentTab, DocumentTabs, documentTabOf } from '../document-tabs/document-tabs';
import { EstimateCard } from '../estimate-card/estimate-card';
import { ESTIMATE_NOUN, groupEstimates, searchEstimates } from '../estimate-groups';
import { EstimatesListService } from '../estimates-list.service';

/**
 * Estimates & Invoices at `/more/estimates-and-invoices` (Story 4.13, layouts/estimates-list/): "‹ More", the tabs
 * Estimates and Invoices, the search, the counter, the Estimates grouped by day, and Add estimate pinned at the bottom.
 *
 * The Estimates are read on every visit (`GET /api/estimates`) with a plain subscription, not an `rxResource`: a
 * resource keeps the app "unstable" while it loads, and the More test that opens this screen with no server behind it
 * waits for stability (as My Items). They are searched and grouped in the browser by the
 * Provider's date (`VISIT_NOW`). The tab and the search live in the URL as `?tab=` and `?q=` (as the Jobs tab), so
 * ← Back from an Estimate brings the screen back as it was. A card opens the Estimate screen of its Job with
 * "‹ Estimates" back to this list and its search. Add estimate is a stub until 4.14; the Invoices tab only says "No
 * invoices yet." until Epic 5.
 */
@Component({
  selector: 'app-estimates-and-invoices-page',
  imports: [
    DocumentTabs,
    EstimateCard,
    Icon,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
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
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly toast = inject(ToastService);
  private readonly now = inject(VISIT_NOW);
  private readonly searchField = viewChild<ElementRef<HTMLInputElement>>('searchField');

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
    this.header.setBack({ label: 'More', url: '/more', stacked: true });
    this.header.setBell(false);
    inject(DestroyRef).onDestroy(() => {
      this.subscription?.unsubscribe();
      this.header.clear();
    });
    this.load();
  }

  protected onInput(event: Event): void {
    this.urlSearch.type((event.target as HTMLInputElement).value);
  }

  protected clearSearch(): void {
    this.urlSearch.type('');
    this.searchField()?.nativeElement.focus();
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

  /** Add estimate: built in 4.14. */
  protected addEstimate(): void {
    this.toast.show('Coming soon', { icon: false });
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
