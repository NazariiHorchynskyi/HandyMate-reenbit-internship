import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { outputFromObservable, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subscription, first, timeout } from 'rxjs';
import { counterText } from '../../../shared/customers/customer-search';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { NoMatch } from '../../../shared/ui/no-match/no-match';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../../shared/ui/screen-state/screen-state';
import { SearchField } from '../../../shared/ui/search-field/search-field';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { DocumentCard } from '../document-card/document-card';
import { groupDocuments, searchDocuments } from '../document-groups';
import { DocumentKind, DocumentRow, LIST_READ_TIMEOUT_MS } from '../document-kinds';

/**
 * One tab of Estimates & Invoices (Design Note 5.5-T2, decision 1; layouts/estimates-list/ and layouts/invoices-list/):
 * the search, the counter, the loading, error and empty states, and the documents of `kind` grouped by the created
 * day, each a `DocumentCard`.
 *
 * The visible counter is hidden from screen readers (`aria-hidden`): a switch re-creates this tab, so its own live
 * region could be missed. It sends its text out instead (`counterChange`: the count, or the empty state's title with
 * no document, also while searching; empty while loading and on error), and the page puts it in its one
 * `role="status"` region, which no switch re-creates.
 *
 * It calls `load` when it is created and on Try again, with a plain subscription, not an `rxResource`: a resource keeps
 * the app "unstable" while it loads, and the More test that opens this screen with no server behind it waits for
 * stability (as My Items). The page decides whether `load` reads or answers at once with the rows it kept (for
 * `LIST_FRESH_MS`). A `load` that has not answered after `LIST_READ_TIMEOUT_MS`, or that ends with no rows at all,
 * shows "Couldn't load." with Try again. The rows are searched and grouped in the browser by the Provider's date
 * (`VISIT_NOW`, provided by the page). The page owns the search text (`?q=`): it gives `text` (as typed) and `search`
 * (trimmed) and gets `typed` back; `opened` tells it a card was tapped.
 */
@Component({
  selector: 'app-document-list-tab',
  imports: [
    DocumentCard,
    NoMatch,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Skeleton,
  ],
  templateUrl: './document-list-tab.html',
  styleUrl: './document-list-tab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentListTab implements OnInit {
  /** Which list: the words, the route segment and the status look. */
  readonly kind = input.required<DocumentKind>();
  /** The read of the list, called on creation and on Try again. */
  readonly load = input.required<() => Observable<readonly DocumentRow[]>>();
  /** What is in the search field, as typed. */
  readonly text = input('');
  /** The search text without the spaces around it; empty when there is no search. */
  readonly search = input('');
  /** Where the worded back of an opened document returns to. */
  readonly returnUrl = input.required<string>();
  /** The Provider typed in the search field. */
  readonly typed = output<string>();
  /** A card was tapped. */
  readonly opened = output<void>();

  private readonly now = inject(VISIT_NOW);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly skeletonCards = [1, 2, 3];

  /** The read: on its way, failed, or its rows. */
  private readonly read = signal<
    | { readonly kind: 'loading' | 'error' }
    | { readonly kind: 'loaded'; readonly items: readonly DocumentRow[] }
  >({ kind: 'loading' });
  private subscription: Subscription | undefined;

  private readonly items = computed(() => {
    const read = this.read();
    return read.kind === 'loaded' ? read.items : [];
  });
  private readonly found = computed(() => searchDocuments(this.items(), this.text()));

  /** The groups by the created day, counted from the Provider's date, never the phone's. */
  protected readonly groups = computed(() => groupDocuments(this.found(), this.now().date));

  protected readonly state = computed<ScreenLoadState>(() => {
    const kind = this.read().kind;
    if (kind !== 'loaded') {
      return kind;
    }
    // A search with no match is `content`: the template shows the shared no-match line.
    return this.items().length === 0 ? 'empty' : 'content';
  });

  /**
   * "3 invoices", or "1 invoice found" while searching; empty while loading, after a failed read and when there is no
   * document at all, also while searching (BUG-060: "No invoices yet." says it).
   */
  protected readonly counter = computed(() => {
    if (this.state() !== 'content') {
      return '';
    }
    const noun = this.kind().noun;
    return counterText(this.found().length, this.search() !== '', noun, noun);
  });

  /**
   * What the page's live region says: the counter, or with no document the empty state's title ("No invoices yet."),
   * also while searching, which is not in a live region of its own (Nazarii's review of BUG-060).
   */
  private readonly announcement = computed(() =>
    this.state() === 'empty' ? this.kind().emptyTitle : this.counter(),
  );

  /** The text for the page's live region each time it changes (see `announcement`). */
  readonly counterChange = outputFromObservable(toObservable(this.announcement));

  constructor() {
    this.destroyRef.onDestroy(() => this.subscription?.unsubscribe());
  }

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.subscription?.unsubscribe();
    this.read.set({ kind: 'loading' });
    // `first()` makes a `load` that completes without an answer an error, as one that never answers.
    this.subscription = this.load()()
      .pipe(timeout(LIST_READ_TIMEOUT_MS), first())
      .subscribe({
        next: (items) => this.read.set({ kind: 'loaded', items }),
        error: () => this.read.set({ kind: 'error' }),
      });
  }
}
