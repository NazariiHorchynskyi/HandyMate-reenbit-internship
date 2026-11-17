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
import { CustomerForm } from '../customer-form/customer-form';
import { CustomerResponse, CustomersClient } from '../../../api/generated/api-client';
import { CUSTOMER_LOAD_ERROR_MESSAGE } from '../customer-messages';
import { counterText, searchCustomers } from '../customer-search';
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

/**
 * The Customers tab (Design Note 2.3-T4): the Provider's Customers A–Z from `GET /api/customers`, the search that
 * filters them in the browser as the Provider types, the counter, and **New customer** in the sticky action bar.
 * A row opens the card at `/customers/{id}`. The title "Customers" is in the shell's screen header.
 *
 * The list is loaded on every visit; nothing is cached. **Try again** in the error banner and **Refresh** in the
 * counter row load it again.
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
  private readonly injector = inject(Injector);
  private readonly newButton = viewChild<ElementRef<HTMLButtonElement>>('newButton');

  protected readonly loadErrorText = CUSTOMER_LOAD_ERROR_MESSAGE;
  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  protected readonly customers = rxResource({ stream: () => this.client.listCustomers() });

  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.customers, (list) => !list?.items.length),
  );

  /** What is in the search field, as typed. */
  protected readonly text = signal('');
  /** The search text without the spaces around it; empty when there is no search. */
  protected readonly search = computed(() => this.text().trim());

  protected readonly rows = computed(() =>
    searchCustomers(this.customers.value()?.items ?? [], this.text()),
  );

  protected readonly counter = computed(() =>
    counterText(this.state() === 'empty' ? 0 : this.rows().length, this.search() !== ''),
  );

  protected readonly formOpen = signal(false);

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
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
    void this.router.navigate(['/customers', customer.id]);
  }
}
