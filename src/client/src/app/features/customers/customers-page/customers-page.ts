import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { CustomerForm } from '../../../shared/customers/customer-form/customer-form';
import { CustomerResponse, CustomersClient } from '../../../api/generated/api-client';
import { ALL_ARCHIVED_MESSAGE } from '../../../shared/customers/customer-messages';
import { counterText, searchCustomers } from '../../../shared/customers/customer-search';
import { compareNames } from '../../../shared/formatting/name-order';
import { NoMatch } from '../../../shared/ui/no-match/no-match';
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
import { SEARCH_URL_DELAY_MS, injectUrlSearch } from '../../../shared/url-search/url-search';
import { SearchField } from '../../../shared/ui/search-field/search-field';
import {
  ARCHIVED_CUSTOMERS_URL,
  CUSTOMERS_URL,
  customerUrlOf,
} from '../../../shared/customers/customer-urls';

// The timing moved to the shared helper (3.7-T2); the Customers tests and callers still import it from here.
export { SEARCH_URL_DELAY_MS };

/**
 * The Customers tab (Design Note 2.3-T4): the Provider's Customers A–Z from `GET /api/customers`, the search that
 * filters them in the browser as the Provider types, the counter, and **Add customer** in the sticky action bar.
 * A row opens the card at `/customers/{id}`. The title "Customers" is in the shell's screen header.
 *
 * The list is loaded on every visit; nothing is cached. **Try again** in the error banner and **Refresh** in the
 * counter row load it again.
 *
 * The search text lives in the URL as `?q=`, so ← Back from a card (history back) brings it back. The rows follow
 * each key at once; the URL is written `SEARCH_URL_DELAY_MS` after the last key, replacing the entry. A row tapped
 * before that writes the text first. The tab bar opens `/customers` with no `q`, which clears the search.
 * With no match, only "No one called '…'." shows: **Add customer** is always at the bottom.
 *
 * The counter row has the link **Archived (3)** to `/customers/archived` on the right, from `archivedCount` of the same
 * answer: "Archived (0)" when none is, and a plain "Archived" when the list failed to load (the count is unknown). With
 * no active Customer left the empty state says "All your customers are archived." (Design Note 2.3-T3). There is no
 * link while the list loads. An empty list has no search field and no counter, only the link (BUG-045).
 */
@Component({
  selector: 'app-customers-page',
  imports: [
    NoMatch,
    CustomerForm,
    Icon,
    RouterLink,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './customers-page.html',
  styleUrl: './customers-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomersPage {
  protected readonly archivedUrl = ARCHIVED_CUSTOMERS_URL;
  protected readonly cardUrlOf = customerUrlOf;

  private readonly client = inject(CustomersClient);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly newButton = viewChild<ElementRef<HTMLButtonElement>>('newButton');

  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  protected readonly customers = rxResource({ stream: () => this.client.listCustomers() });

  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.customers, (list) => !list?.items.length),
  );

  /** The search text, kept in the URL as `?q=` (the shared helper has the timing). */
  private readonly urlSearch = injectUrlSearch();
  /** What is in the search field, as typed. */
  protected readonly text = this.urlSearch.text;
  /** The search text without the spaces around it; empty when there is no search. */
  protected readonly search = this.urlSearch.search;

  /** The list in the order of every list of names; sorted once, not on every key of the search. */
  private readonly sorted = computed(() =>
    [...(this.customers.value()?.items ?? [])].sort(compareNames),
  );
  protected readonly rows = computed(() => searchCustomers(this.sorted(), this.text()));

  protected readonly counter = computed(() =>
    counterText(this.rows().length, this.search() !== ''),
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

  /** The empty state: "No customers yet." with a line under it, or, when every Customer is archived, one title. */
  protected readonly emptyTitle = computed(() =>
    this.archivedCount() > 0 ? ALL_ARCHIVED_MESSAGE : 'No customers yet.',
  );
  protected readonly emptyText = computed(() =>
    this.archivedCount() > 0 ? '' : 'Add your first customer.',
  );

  protected readonly formOpen = signal(false);

  protected onSearch(value: string): void {
    this.urlSearch.type(value);
  }

  /**
   * Clear search (BUG-015): the field is emptied and every row shows at once, `?q=` leaves the URL after the usual
   * delay, as on Jobs, and the focus goes back to the field.
   */

  /** A row is tapped: a text still waiting for the URL goes into the current entry now, so ← Back finds it. */
  protected writePendingSearch(): void {
    this.urlSearch.writePending();
  }

  protected reload(): void {
    this.customers.reload();
  }

  protected openForm(): void {
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    // Some browsers do not focus a button on a click, so the sheet cannot always find its opener.
    afterNextRender(() => this.newButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onSaved(customer: CustomerResponse): void {
    this.formOpen.set(false);
    void this.router.navigate([CUSTOMERS_URL, customer.id]);
  }
}
