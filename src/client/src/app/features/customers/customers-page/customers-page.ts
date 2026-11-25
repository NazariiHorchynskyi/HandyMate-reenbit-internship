import { Location } from '@angular/common';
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
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CustomerForm } from '../../../shared/customers/customer-form/customer-form';
import { CustomerResponse, CustomersClient } from '../../../api/generated/api-client';
import {
  ALL_ARCHIVED_MESSAGE,
  CUSTOMER_LOAD_ERROR_MESSAGE,
} from '../../../shared/customers/customer-messages';
import { counterText, searchCustomers } from '../../../shared/customers/customer-search';
import { Icon } from '../../../shared/ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';

/** How long after the last key the search text is written into the URL as `?q=` (Design Note 2.3-T4, decision 3). */
export const SEARCH_URL_DELAY_MS = 300;

/**
 * The Customers tab (Design Note 2.3-T4): the Provider's Customers A–Z from `GET /api/customers`, the search that
 * filters them in the browser as the Provider types, the counter, and **New customer** in the sticky action bar.
 * A row opens the card at `/customers/{id}`. The title "Customers" is in the shell's screen header.
 *
 * The list is loaded on every visit; nothing is cached. **Try again** in the error banner and **Refresh** in the
 * counter row load it again.
 *
 * The search text lives in the URL as `?q=`, so ← Back from a card (history back) brings it back. The rows follow
 * each key at once; the URL is written `SEARCH_URL_DELAY_MS` after the last key, replacing the entry. A row tapped
 * before that writes the text first. The tab bar opens `/customers` with no `q`, which clears the search.
 * With no match, **Add 'Greg' as a new customer** opens the form with Name filled in.
 *
 * The counter row has the link **Archived (3)** to `/customers/archived` on the right, from `archivedCount` of the same
 * answer: "Archived (0)" when none is, and a plain "Archived" when the list failed to load (the count is unknown). With
 * no active Customer left the empty state says "All your customers are archived." (Design Note 2.3-T3). There is no
 * link while the list loads.
 */
@Component({
  selector: 'app-customers-page',
  imports: [
    CustomerForm,
    Icon,
    RouterLink,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './customers-page.html',
  styleUrl: './customers-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomersPage {
  private readonly client = inject(CustomersClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly newButton = viewChild<ElementRef<HTMLButtonElement>>('newButton');

  protected readonly loadErrorText = CUSTOMER_LOAD_ERROR_MESSAGE;
  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  protected readonly customers = rxResource({ stream: () => this.client.listCustomers() });

  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.customers, (list) => !list?.items.length),
  );

  /** What is in the search field, as typed. */
  protected readonly text = signal(this.route.snapshot.queryParamMap.get('q') ?? '');
  /** The search text without the spaces around it; empty when there is no search. */
  protected readonly search = computed(() => this.text().trim());

  protected readonly rows = computed(() =>
    searchCustomers(this.customers.value()?.items ?? [], this.text()),
  );

  protected readonly counter = computed(() =>
    this.state() === 'empty'
      ? counterText(0, false)
      : counterText(this.rows().length, this.search() !== ''),
  );

  /** How many Customers are archived; 0 while the list loads or failed to load. */
  protected readonly archivedCount = computed(() => {
    const state = this.state();
    return state === 'content' || state === 'empty'
      ? (this.customers.value()?.archivedCount ?? 0)
      : 0;
  });

  /** The words of the link: "Archived (3)", or "Archived" with no count when the list failed to load. */
  protected readonly archivedLabel = computed(() =>
    this.state() === 'error' ? 'Archived' : `Archived (${this.archivedCount()})`,
  );

  /** The empty state: "No customers yet" with a line under it, or, when every Customer is archived, one title. */
  protected readonly emptyTitle = computed(() =>
    this.archivedCount() > 0 ? ALL_ARCHIVED_MESSAGE : 'No customers yet',
  );
  protected readonly emptyText = computed(() =>
    this.archivedCount() > 0 ? '' : 'Add your first customer.',
  );

  protected readonly formOpen = signal(false);
  /** The Name the open form starts with: the search text for "Add 'Greg'", empty for New customer. */
  protected readonly formName = signal('');

  /** The URL write waiting for the end of typing. */
  private urlTimer: ReturnType<typeof setTimeout> | undefined;
  /** The last `q` this page wrote: its own navigation, which may end after more keys, never replaces the text. */
  private writtenQ: string | undefined;

  constructor() {
    // Another `q` in the URL (the tab bar's `/customers` while a search is on) replaces the text. The page's own
    // writes are skipped, so they change nothing while the Provider types.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const q = params.get('q') ?? '';
      if (q !== this.search() && q !== this.writtenQ) {
        this.cancelUrlWrite();
        this.text.set(q);
      }
    });
    inject(DestroyRef).onDestroy(() => this.cancelUrlWrite());
  }

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
    this.cancelUrlWrite();
    this.urlTimer = setTimeout(() => {
      this.urlTimer = undefined;
      this.writtenQ = this.search();
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { q: this.writtenQ || null },
        replaceUrl: true,
      });
    }, SEARCH_URL_DELAY_MS);
  }

  /**
   * A row is tapped: a text still waiting for the URL goes into the current entry now, without a navigation of its
   * own (it would cancel the row's), so ← Back from the card finds it.
   */
  protected writePendingSearch(): void {
    if (this.urlTimer === undefined) {
      return;
    }
    this.cancelUrlWrite();
    const url = this.router
      .createUrlTree([], { relativeTo: this.route, queryParams: { q: this.search() || null } })
      .toString();
    this.location.replaceState(url, '', this.location.getState());
  }

  protected reload(): void {
    this.customers.reload();
  }

  protected openForm(name = ''): void {
    this.formName.set(name);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    // Some browsers do not focus a button on a click, so the sheet cannot always find its opener.
    afterNextRender(() => this.newButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onSaved(customer: CustomerResponse): void {
    this.formOpen.set(false);
    void this.router.navigate(['/customers', customer.id]);
  }

  private cancelUrlWrite(): void {
    clearTimeout(this.urlTimer);
    this.urlTimer = undefined;
  }
}
