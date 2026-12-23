import { DOCUMENT, Location } from '@angular/common';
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
  linkedSignal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { openingStateOf } from '../../../shared/history/opening-state';
import { returnTargetOf } from '../../../shared/history/return-target';
import { ARCHIVED_CUSTOMERS_URL, CUSTOMERS_URL } from '../../../shared/customers/customer-urls';
import { isNotFound } from '../../../api/api-errors';
import {
  CustomerAddressResponse,
  CustomerResponse,
  CustomersClient,
} from '../../../api/generated/api-client';
import {
  HEADER_ACTION_ID,
  HeaderBack,
  ScreenHeaderService,
} from '../../../layout/provider-shell/screen-header/screen-header.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { errorMessageFor } from '../../../api/error-messages';
import { formatPhone } from '../../../shared/formatting/phone';
import { Banner } from '../../../shared/ui/banner/banner';
import { Icon } from '../../../shared/ui/icon/icon';
import { LockLine } from '../../../shared/ui/lock-line/lock-line';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerError } from '../../../shared/customers/customer-errors';
import { CustomerForm } from '../../../shared/customers/customer-form/customer-form';
import {
  ARCHIVED_CARD_MESSAGE,
  CUSTOMER_NOT_FOUND_MESSAGE,
  RESTORE_ERROR_MESSAGE,
  restoredMessage,
} from '../../../shared/customers/customer-messages';
import { CustomerService } from '../../../shared/customers/customer.service';

/**
 * The Customer card at `/customers/{id}` (Design Note 2.1-T4): the saved Customer read from the server, with each
 * phone a tap-to-call link and each Address plain text. The name is the screen title and **Edit**
 * the action, both in the screen header (`ScreenHeaderService`); **Edit** opens the form of 2.1-T3. The way to the
 * card from a list row comes with 2.2-T3.
 *
 * Archive, Restore and Delete (Design Notes 2.3-T3 and 2.3-T6):
 * - An archive or a delete from the Edit sheet opens the Customers list in place of the card, with no toast, so browser
 *   Back does not come back to it. When the list does not open, the card shows the Customer archived or gone.
 * - Whatever request of the sheet or the card finds the Customer gone (`404`), the sheet closes and the card says "This
 *   customer no longer exists.", with the focus on it.
 * - After a refused delete (a new Job, or archived meanwhile) the sheet stays open and hands over the Customer it read
 *   again; the card shows it once the sheet closes.
 * - An archived card (`archivedAt`) is read-only: no **Edit** (the header shows the bell), and the neutral banner
 *   "This customer is archived." with **Restore**. Restore (one request at a time) takes the answer, so the banner
 *   goes and **Edit** comes back, with the toast "Linda Carter restored.". No connection or a `5xx` shows a danger
 *   banner above it with **Try again**; a `409` reads the card again; a `404` shows the gone state.
 */
@Component({
  selector: 'app-customer-page',
  imports: [
    Banner,
    CustomerForm,
    Icon,
    LockLine,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
  ],
  providers: [CustomerService],
  templateUrl: './customer-page.html',
  styleUrl: './customer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerPage {
  private readonly client = inject(CustomersClient);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly header = inject(ScreenHeaderService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly history = inject(APP_HISTORY);
  private readonly toast = inject(ToastService);
  private readonly service = inject(CustomerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly restoreMessage = viewChild<Banner>('restoreMessage');
  private readonly archivedMessage = viewChild<Banner>('archivedMessage');
  private readonly goneMessage = viewChild<ElementRef<HTMLElement>>('goneMessage');

  protected readonly notFoundText = CUSTOMER_NOT_FOUND_MESSAGE;
  protected readonly archivedText = ARCHIVED_CARD_MESSAGE;
  /** Restore is on its way. */
  protected readonly restoring = this.service.saving;
  protected readonly formatPhone = formatPhone;

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    {
      initialValue: this.route.snapshot.paramMap.get('id') ?? '',
    },
  );

  protected readonly customer = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.client.getCustomer(params),
  });

  /**
   * A restore or a request of the Edit sheet found the Customer gone, or they were deleted here and the list did not
   * open. It belongs to this Customer, like the Edit sheet.
   */
  private readonly gone = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => false,
  });

  /**
   * The Customer as the open Edit sheet read it again after a refused delete or by Reload. It waits for the sheet to close: a new
   * `customer` would rebuild the form and drop what was typed.
   */
  private readonly latest = linkedSignal<string, CustomerResponse | null>({
    source: this.id,
    computation: () => null,
  });

  /** The danger banner of a failed restore, with Try again; none when there is no failure to show. */
  protected readonly restoreFailure = linkedSignal<string, string | null>({
    source: this.id,
    computation: () => null,
  });

  /** The Customer is gone, or never was this Provider's (the API tells the two apart from nobody). */
  protected readonly notFound = computed(
    () => this.gone() || (this.customer.status() === 'error' && isNotFound(this.customer.error())),
  );

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.customer));

  /**
   * The Edit sheet is open. It belongs to this Customer: when the route id changes (the form's "Open existing
   * customer" link leads to another card, and this page is reused), it closes with what was typed, as the link
   * says, instead of turning into an empty New customer form.
   */
  protected readonly editing = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => false,
  });

  /**
   * Where the card was opened from, read for every card shown: the router keeps this page when one card opens
   * another. `null` for the Customers list and any other way in.
   */
  private readonly opener = computed(() => {
    this.id();
    return untracked(() => returnTargetOf(openingStateOf(this.router, this.location)));
  });

  /**
   * The Customer on the card is active: loaded, this card's, and not archived (or restored here). While it is read
   * again or a read fails, the last answer for this card stands, so a restored card keeps "‹ Customers" (PR review).
   */
  private readonly active = linkedSignal<{ id: string; customer?: CustomerResponse }, boolean>({
    source: () => ({
      id: this.id(),
      customer: this.customer.hasValue() ? this.customer.value() : undefined,
    }),
    computation: ({ id, customer }, previous) => {
      if (customer?.id === id) {
        return !customer.archivedAt;
      }
      return previous?.source.id === id ? previous.value : false;
    },
  });

  /** Opened from the list of archived Customers (its path, whatever query it may carry). */
  private readonly fromArchived = computed(() => {
    const opener = this.opener();
    return !!opener && this.pathOf(opener.url) === this.pathOf(ARCHIVED_CUSTOMERS_URL);
  });

  /**
   * The back once a Customer opened from Archived customers is active again: that list no longer shows it, so
   * "‹ Customers" opens the list of active Customers (developer decision): back to it when it is two entries before
   * (Customers › Archived › this card), with its search; else in place of the card. Browser Back never comes back to
   * the card.
   */
  private readonly backToCustomers: HeaderBack = {
    label: 'Customers',
    url: CUSTOMERS_URL,
    run: () => void this.history.backTo(CUSTOMERS_URL, 2),
  };

  constructor() {
    // Opened from Archived customers: "‹ Archived", back to that list (BUG-019, developer decision), also while the
    // Customer is read; once it is active (Restore here or before), "‹ Customers" (above). Any other way in: the tab's
    // "‹ Customers".
    effect(() => {
      const opener = this.opener();
      this.header.setBack(
        this.fromArchived() && this.active()
          ? this.backToCustomers
          : opener
            ? { label: opener.label, url: opener.url }
            : null,
      );
    });
    // The name and Edit go to the header once the Customer is there; until then (and on an error) it says "Customer".
    // An archived Customer has no Edit, so the header shows the bell. Only the title and the action change here, so
    // the back stays.
    effect(() => {
      const customer =
        this.state() === 'content' && !this.notFound() ? this.customer.value() : undefined;
      if (customer) {
        this.header.set(
          customer.name,
          customer.archivedAt ? null : { label: 'Edit', run: () => this.edit() },
        );
      } else {
        this.header.set(null, null);
      }
    });
    inject(DestroyRef).onDestroy(() => this.header.clear());
  }

  protected telHref(phone: string): string {
    return `tel:+1${phone}`;
  }

  /** Home, Rental and Work as they are; with Other, the Customer's own text. */
  protected addressLabel(address: CustomerAddressResponse): string {
    return address.otherLabel || address.label;
  }

  protected edit(): void {
    this.editing.set(true);
  }

  /** The form saved: the card shows the new data. The form has shown "Saved." itself. */
  protected onSaved(customer: CustomerResponse): void {
    // Newer than anything the form read before it.
    this.latest.set(null);
    this.customer.set(customer);
    this.closeForm();
  }

  /** The form read the Customer again and stays open. */
  protected onReread(customer: CustomerResponse): void {
    this.latest.set(customer);
  }

  protected closeForm(): void {
    const latest = this.latest();
    if (latest !== null) {
      this.latest.set(null);
      this.customer.set(latest);
    }
    this.editing.set(false);
    this.focusAfterForm();
  }

  /**
   * The form archived the Customer: the list opens in place of the card, which Back would only show archived. When it
   * does not open, the card shows them archived.
   */
  protected async onArchived(customer: CustomerResponse): Promise<void> {
    if (await this.staysOnCard()) {
      this.latest.set(null);
      this.customer.set(customer);
      this.editing.set(false);
      this.focusAfterForm();
    }
  }

  /** The form deleted the Customer: the list opens in place of the card. When it does not open, the card says they are gone. */
  protected async onDeleted(): Promise<void> {
    if (await this.staysOnCard()) {
      this.showGone();
    }
  }

  /**
   * Opens the Customers list in place of the card. True when the Provider is still on this card after it: the navigation
   * was refused or its code did not load, and the locked form must not stay.
   */
  private async staysOnCard(): Promise<boolean> {
    const id = this.id();
    try {
      if (await this.router.navigateByUrl(CUSTOMERS_URL, { replaceUrl: true })) {
        return false;
      }
    } catch {
      // As a refused one.
    }
    return !this.destroyRef.destroyed && this.id() === id;
  }

  /** The Customer is gone: the Edit sheet closes with what was typed, and the card says so. */
  protected showGone(): void {
    this.editing.set(false);
    this.gone.set(true);
    afterNextRender(() => this.goneMessage()?.nativeElement.focus(), { injector: this.injector });
  }

  /** The path of an app URL, without its query or fragment ("customers/archived"). */
  private pathOf(url: string): string {
    return this.router.parseUrl(url).root.children['primary']?.toString() ?? '';
  }

  /** **Restore** in the archived banner, and **Try again** after a failed restore. */
  protected async restore(): Promise<void> {
    const id = this.id();
    if (this.customer.value()?.id !== id || this.service.saving()) {
      return;
    }
    const result = await this.service.restore(id);
    // Another card opened meanwhile (this page is reused): the answer is not about it.
    if (this.destroyRef.destroyed || this.id() !== id) {
      return;
    }
    switch (result.kind) {
      case 'saved':
        this.restoreFailure.set(null);
        this.customer.set(result.customer);
        this.toast.show(restoredMessage(result.customer.name));
        // The Restore button is gone; Edit is back in its place in the header.
        this.focusHeaderAction();
        return;
      case 'failed':
        this.onRestoreFailed(result.error);
        return;
      case 'busy':
        return;
    }
  }

  private onRestoreFailed(error: CustomerError): void {
    switch (error.kind) {
      case 'conflict':
        this.restoreFailure.set(null);
        this.customer.reload();
        return;
      case 'notFound':
        this.showGone();
        return;
      case 'network':
        this.showRestoreFailure(RESTORE_ERROR_MESSAGE);
        return;
      case 'banner':
        this.showRestoreFailure(error.message);
        return;
      default:
        this.showRestoreFailure(errorMessageFor(undefined));
    }
  }

  private showRestoreFailure(text: string): void {
    this.restoreFailure.set(text);
    afterNextRender(() => this.restoreMessage()?.focus(), { injector: this.injector });
  }

  /** The focus after the Edit sheet: Edit, or the banner of an archived Customer, who has no Edit. */
  private focusAfterForm(): void {
    if (this.customer.hasValue() && this.customer.value().archivedAt) {
      afterNextRender(() => this.archivedMessage()?.focus(), { injector: this.injector });
    } else {
      this.focusHeaderAction();
    }
  }

  private focusHeaderAction(): void {
    // Some browsers do not focus a button on a click, so the sheet cannot always find its opener.
    afterNextRender(() => this.document.getElementById(HEADER_ACTION_ID)?.focus(), {
      injector: this.injector,
    });
  }
}
