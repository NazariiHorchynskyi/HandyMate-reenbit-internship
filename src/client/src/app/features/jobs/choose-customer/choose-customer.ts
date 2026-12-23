import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import {
  CustomerListItemResponse,
  CustomerResponse,
  CustomersClient,
} from '../../../api/generated/api-client';
import { toCustomerError } from '../../../shared/customers/customer-errors';
import { CustomerForm } from '../../../shared/customers/customer-form/customer-form';
import {
  ALL_ARCHIVED_MESSAGE,
  CUSTOMER_LOAD_ERROR_MESSAGE,
} from '../../../shared/customers/customer-messages';
import { counterText, matchCustomers } from '../../../shared/customers/customer-search';
import { compareNames } from '../../../shared/formatting/name-order';
import { NoMatch } from '../../../shared/ui/no-match/no-match';
import { Banner } from '../../../shared/ui/banner/banner';
import { BackHeader } from '../../../shared/ui/back-header/back-header';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ChooseCustomerRow } from '../choose-customer-row/choose-customer-row';
import { SearchField } from '../../../shared/ui/search-field/search-field';

/**
 * The Customer that Choose customer hands to the New Job form: the part of `CustomerResponse` the form reads (the
 * contract of 3.1-T2b, `job-form.spec.ts`). From a list row, `addresses` holds at most the first Address.
 */
export interface ChosenCustomer {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  /** Every phone as 10 digits, in the saved order; empty when none. */
  readonly phones: readonly string[];
  readonly addresses: readonly { readonly text: string }[];
}

/** The Customer of a list row as the New Job form reads it. */
function chosenOfItem(item: CustomerListItemResponse): ChosenCustomer {
  return {
    id: item.id,
    name: item.name,
    email: item.email,
    phones: item.phones,
    addresses: item.firstAddress ? [{ text: item.firstAddress }] : [],
  };
}

/** A saved or read Customer as the New Job form reads it. */
function chosenOfCustomer(customer: CustomerResponse): ChosenCustomer {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phones: customer.phones,
    addresses: customer.addresses.map((address) => ({ text: address.text })),
  };
}

/**
 * The Choose customer screen (Design Note 3.2-T2c, drawn in 3.2-T2a), shown by the New Job page in place of its form,
 * which stays mounted: a full-screen panel with "‹ New job", the title "Choose customer", the search, the active
 * Customers A–Z from `GET /api/customers`, and **Add customer** in the sticky action bar, which opens the Customer form
 * over it, always empty. With no findings only "No one called '{text}'." shows; with every Customer archived the empty
 * state says "All your customers are archived." and, as decided, offers only **Add customer**: archived Customers are
 * restored on the Customers tab (BA decisions, 25 Nov 2026).
 *
 * - `chosen` returns a Customer from a row, from Save in the form (with no "Saved." toast: the New Job form shows the
 *   chosen Customer), or from **Choose {name}** in its duplicate banner (taken from the loaded list, else read with
 *   `GET /api/customers/{id}`). When that read finds the Customer gone, the banner goes and the form stays as typed.
 * - `closed` is "‹ New job", or Esc on the screen (not on the form's sheet, which takes its own Esc).
 * - The list is loaded each time the screen opens; the search filters it in the browser (`matchCustomers`).
 * - With `notice` the screen opened by itself, because the chosen Customer is gone (Design Note 2.3-T6,
 *   choose_customer_gone_360): an amber banner above the search says so, whatever state the list is in, until the screen
 *   closes.
 * - Focus: the panel when it opens (the banner when there is one), so no keyboard pops up; the button that opened the form when it closes.
 */
@Component({
  selector: 'app-choose-customer',
  imports: [
    NoMatch,
    BackHeader,
    Banner,
    ChooseCustomerRow,
    CustomerForm,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './choose-customer.html',
  styleUrl: './choose-customer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseCustomer {
  /** Why the screen opened by itself, in a warning banner above the search; none when the Provider opened it. */
  readonly notice = input<string | null>(null);

  readonly chosen = output<ChosenCustomer>();
  readonly closed = output<void>();

  private readonly client = inject(CustomersClient);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly noticeBanner = viewChild(Banner);
  private readonly newButton = viewChild<ElementRef<HTMLButtonElement>>('newButton');
  private readonly searchField = viewChild(SearchField);
  private readonly form = viewChild(CustomerForm);

  protected readonly titleId = 'choose-customer-title';
  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  protected readonly customers = rxResource({ stream: () => this.client.listCustomers() });

  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.customers, (list) => !list?.items.length),
  );

  /** The empty state: "No customers yet." with a line under it, or, when every Customer is archived, one title. */
  private readonly allArchived = computed(
    () => this.state() === 'empty' && (this.customers.value()?.archivedCount ?? 0) > 0,
  );
  protected readonly emptyTitle = computed(() =>
    this.allArchived() ? ALL_ARCHIVED_MESSAGE : 'No customers yet.',
  );
  protected readonly emptyText = computed(() =>
    this.allArchived() ? '' : 'Add your first customer.',
  );

  /** What is in the search field, as typed. */
  protected readonly text = signal('');
  /** The search text without the spaces around it; empty when there is no search. */
  protected readonly search = computed(() => this.text().trim());

  /** The list in the order of every list of names; sorted once, not on every key of the search. */
  private readonly sorted = computed(() =>
    // A failed list has no value to read (`value()` throws then).
    [...(this.customers.hasValue() ? this.customers.value().items : [])].sort(compareNames),
  );
  protected readonly matches = computed(() => matchCustomers(this.sorted(), this.text()));

  protected readonly counter = computed(() =>
    counterText(this.matches().length, this.search() !== ''),
  );

  protected readonly formOpen = signal(false);
  /**
   * The read of **Choose {name}** on its way (`GET /api/customers/{id}`), as a token of its own: opening, closing or
   * saving the form drops it, so a late answer never chooses for a form the Provider has left.
   */
  private readonly duplicateRead = signal<object | null>(null);

  constructor() {
    afterNextRender(() => {
      const banner = this.noticeBanner();
      if (banner) {
        banner.focus();
      } else {
        this.panel().nativeElement.focus();
      }
    });
  }

  protected onSearch(value: string): void {
    this.text.set(value);
  }

  protected reload(): void {
    this.customers.reload();
  }

  protected choose(item: CustomerListItemResponse): void {
    this.chosen.emit(chosenOfItem(item));
  }

  /** Esc: in the search field with text it clears the text (every browser alike); elsewhere it closes the screen. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || this.formOpen()) {
      return;
    }
    event.preventDefault();
    if (this.searchField()?.isField(event.target) && this.text() !== '') {
      this.text.set('');
      return;
    }
    this.closed.emit();
  }

  /** **Add customer** opens the form empty. */
  protected openForm(): void {
    this.duplicateRead.set(null);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.duplicateRead.set(null);
    this.formOpen.set(false);
    // Some browsers do not focus a button on a click, so the sheet cannot always find its opener.
    afterNextRender(() => this.newButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onSaved(customer: CustomerResponse): void {
    this.duplicateRead.set(null);
    this.chosen.emit(chosenOfCustomer(customer));
  }

  /**
   * **Choose {name}** in the duplicate banner: the 409 names only the id and the name, so the Customer comes from the
   * loaded list, else from `GET /api/customers/{id}` (archived, or added on another device). A read that the API
   * answers with `404 resource.not_found` (the Customer was deleted on another device meanwhile; a bare `404` with no
   * body is not the API's answer) takes the duplicate banner away, so the next Save makes a new Customer, and keeps what
   * was typed, with no toast. Any other failed read keeps the form open with what was typed and says so in a toast.
   * While the read is on its way a second tap sends nothing, and an answer that arrives after the form was closed,
   * opened again or saved chooses nothing.
   */
  protected async onDuplicateChosen(duplicate: { readonly id: string }): Promise<void> {
    if (this.duplicateRead() !== null) {
      return;
    }
    // A failed list has no value to read (`value()` throws then).
    const items = this.customers.hasValue() ? this.customers.value().items : [];
    const item = items.find((customer) => customer.id === duplicate.id);
    if (item) {
      this.chosen.emit(chosenOfItem(item));
      return;
    }
    const read = {};
    this.duplicateRead.set(read);
    const current = () => !this.destroyRef.destroyed && this.duplicateRead() === read;
    try {
      const customer = await firstValueFrom(this.client.getCustomer(duplicate.id));
      if (current()) {
        this.chosen.emit(chosenOfCustomer(customer));
      }
    } catch (error) {
      if (current()) {
        if (toCustomerError(error).kind === 'notFound') {
          this.form()?.forgetDuplicate(duplicate.id);
        } else {
          this.toast.show(CUSTOMER_LOAD_ERROR_MESSAGE, { icon: false });
        }
      }
    } finally {
      if (this.duplicateRead() === read) {
        this.duplicateRead.set(null);
      }
    }
  }
}
