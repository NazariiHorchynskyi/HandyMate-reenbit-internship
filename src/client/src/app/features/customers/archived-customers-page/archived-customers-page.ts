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
  viewChildren,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { returnStateOf } from '../../../shared/history/return-target';
import { FROM_ARCHIVED, customerUrlOf } from '../../../shared/customers/customer-urls';
import { errorMessageFor } from '../../../api/error-messages';
import { CustomersClient } from '../../../api/generated/api-client';
import { NoMatch } from '../../../shared/ui/no-match/no-match';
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
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerError } from '../../../shared/customers/customer-errors';
import {
  ARCHIVED_NOTE,
  NO_ARCHIVED_TEXT,
  NO_ARCHIVED_TITLE,
  RESTORE_ERROR_MESSAGE,
  noArchivedMatchMessage,
  restoredMessage,
} from '../../../shared/customers/customer-messages';
import {
  ARCHIVED_CUSTOMER_NOUN,
  CustomerRow,
  counterText,
  searchCustomers,
} from '../../../shared/customers/customer-search';
import { CustomerService } from '../../../shared/customers/customer.service';
import { compareNames } from '../../../shared/formatting/name-order';
import { SearchField } from '../../../shared/ui/search-field/search-field';

/** A restore that failed and can be tried again: the row and the text of the banner. */
interface RestoreFailure {
  readonly row: CustomerRow;
  readonly text: string;
}

/**
 * Archived customers at `/customers/archived` (Design Note 2.3-T3), opened by **Archived (N)** on the Customers list:
 * the Provider's archived Customers A–Z from `GET /api/customers?archived=true`, the search that filters them in the
 * browser as the Provider types (the rules of the main list, not kept in the URL), the counter, and the note under the
 * list. A row opens the archived card at `/customers/{id}`; its **Restore** button brings the Customer back at once.
 *
 * - The list is loaded on every visit; `archivedCount` of the answer is ignored.
 * - Restore: one at a time (a spinner on that button, the others disabled). Success removes the row from the loaded
 *   list with no reload, and shows the toast "Linda Carter restored."; the last one leaves the empty state. No
 *   connection or a `5xx` keeps the row and shows a danger banner at the top with **Try again** (the same restore);
 *   a `404` or a `409` loads the list again.
 */
@Component({
  selector: 'app-archived-customers-page',
  imports: [
    NoMatch,
    Banner,
    Icon,
    RouterLink,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Skeleton,
    Spinner,
  ],
  providers: [CustomerService],
  templateUrl: './archived-customers-page.html',
  styleUrl: './archived-customers-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArchivedCustomersPage {
  private readonly client = inject(CustomersClient);
  private readonly service = inject(CustomerService);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly failureMessage = viewChild<Banner>('failureMessage');
  private readonly searchField = viewChild(SearchField);
  private readonly screenState = viewChild.required(ScreenState, { read: ElementRef<HTMLElement> });
  private readonly restoreButtons = viewChildren<ElementRef<HTMLButtonElement>>('restoreButton');

  protected readonly emptyTitle = NO_ARCHIVED_TITLE;
  protected readonly emptyText = NO_ARCHIVED_TEXT;
  protected readonly note = ARCHIVED_NOTE;
  protected readonly skeletonRows = [1, 2, 3];
  /** A card opened from this list says "‹ Archived" and goes back here (BUG-019, developer decision). */
  protected readonly cardState = returnStateOf(FROM_ARCHIVED);
  protected readonly cardUrlOf = customerUrlOf;

  protected readonly customers = rxResource({
    stream: () => this.client.listCustomers(true),
  });

  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.customers, (list) => !list?.items.length),
  );

  /** What is in the search field, as typed. */
  protected readonly text = signal('');
  /** The search text without the spaces around it; empty when there is no search. */
  protected readonly search = computed(() => this.text().trim());

  /** The list in the order of every list of names; sorted once, not on every key of the search. */
  private readonly sorted = computed(() =>
    [...(this.customers.value()?.items ?? [])].sort(compareNames),
  );
  protected readonly rows = computed(() => searchCustomers(this.sorted(), this.text()));

  /** "3 archived customers"; while searching "2 archived customers found"; the empty list has no search to count. */
  protected readonly counter = computed(() =>
    this.state() === 'empty'
      ? counterText(0, false, ARCHIVED_CUSTOMER_NOUN)
      : counterText(
          this.rows().length,
          this.search() !== '',
          ARCHIVED_CUSTOMER_NOUN,
          ARCHIVED_CUSTOMER_NOUN,
        ),
  );

  protected readonly noMatch = computed(() => noArchivedMatchMessage(this.search()));

  /** The id of the Customer whose restore is on its way; `null` when none is. */
  protected readonly restoring = signal<string | null>(null);

  /** The danger banner of the last failed restore, with Try again. */
  protected readonly failure = signal<RestoreFailure | null>(null);

  constructor() {
    // The empty state takes the place of the search field and the rows (BUG-030). When one of them had the focus (typing
    // while the list loads, or Restore of a Customer changed elsewhere), the empty state takes it, not `<body>`. The
    // effect runs before the view is drawn again, so the control that had the focus is still there to be found.
    effect(() => {
      if (this.state() === 'empty' && this.host.contains(this.document.activeElement)) {
        afterNextRender(
          () => {
            if (this.document.activeElement === this.document.body) {
              this.screenState().nativeElement.focus();
            }
          },
          { injector: this.injector },
        );
      }
    });
  }

  protected onSearch(value: string): void {
    this.text.set(value);
  }

  protected reload(): void {
    this.customers.reload();
  }

  /** **Try again** in the failure banner: the same restore once more. */
  protected retry(): void {
    const failure = this.failure();
    if (failure !== null) {
      void this.restore(failure.row);
    }
  }

  protected async restore(row: CustomerRow): Promise<void> {
    if (this.restoring() !== null) {
      return;
    }
    this.restoring.set(row.id);
    const result = await this.service.restore(row.id);
    this.restoring.set(null);
    if (this.destroyRef.destroyed) {
      return;
    }
    switch (result.kind) {
      case 'saved':
        this.onRestored(row, result.customer.name);
        return;
      case 'failed':
        this.onFailed(row, result.error);
        return;
      case 'busy':
        return;
    }
  }

  private onRestored(row: CustomerRow, name: string): void {
    const index = this.rows().findIndex((shown) => shown.id === row.id);
    // Another row's failure stays: that Customer is still archived and its Try again still applies.
    if (this.failure()?.row.id === row.id) {
      this.failure.set(null);
    }
    this.customers.update(
      (list) => list && { ...list, items: list.items.filter((item) => item.id !== row.id) },
    );
    this.toast.show(restoredMessage(name));
    // The button that had the focus is gone: the next row's Restore takes it, else the one before, else the search
    // field (the search finds no one else), else the empty state (no search field there, BUG-030).
    afterNextRender(
      () => {
        const buttons = this.restoreButtons();
        const next = buttons[index] ?? buttons[index - 1];
        if (next) {
          next.nativeElement.focus();
        } else {
          const searchField = this.searchField();
          if (searchField) {
            searchField.focus();
          } else {
            this.screenState().nativeElement.focus();
          }
        }
      },
      { injector: this.injector },
    );
  }

  private onFailed(row: CustomerRow, error: CustomerError): void {
    switch (error.kind) {
      case 'conflict':
      case 'notFound':
        // Changed or gone elsewhere: the list as it is now.
        this.failure.set(null);
        this.customers.reload();
        return;
      case 'network':
        this.showFailure(row, RESTORE_ERROR_MESSAGE);
        return;
      case 'banner':
        this.showFailure(row, error.message);
        return;
      default:
        this.showFailure(row, errorMessageFor(undefined));
    }
  }

  private showFailure(row: CustomerRow, text: string): void {
    this.failure.set({ row, text });
    afterNextRender(() => this.failureMessage()?.focus(), { injector: this.injector });
  }
}
