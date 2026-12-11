import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import {
  CustomerListItemResponse,
  CustomerResponse,
  CustomersClient,
} from '../../api/generated/api-client';
import { returnStateOf } from '../../shared/history/return-target';
import { AppHistoryService } from '../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../layout/provider-shell/screen-header/screen-header';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ArchivedCustomersPage } from './archived-customers-page/archived-customers-page';
import { CustomerPage } from './customer-page/customer-page';
import { CUSTOMERS_ROUTES } from './customers.routes';

/** Stands in for `ProviderShell`: the screen header over the screen. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [AppHistoryService, ToastService],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

const ARCHIVED_ANA: CustomerListItemResponse = {
  id: 'id-ana',
  name: 'Ana Ruiz',
  email: 'ana@example.com',
  phones: [],
  firstAddress: undefined,
};

function archivedCard(): CustomerResponse {
  return {
    id: 'id-ana',
    name: 'Ana Ruiz',
    email: 'ana@example.com',
    phones: [],
    addresses: [],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    version: 1,
    archivedAt: '2026-12-01T10:00:00Z',
  };
}

describe('CUSTOMERS_ROUTES', () => {
  let harness: RouterTestingHarness;
  let getCustomer: ReturnType<typeof vi.fn>;
  let listItems: CustomerListItemResponse[];

  beforeEach(async () => {
    getCustomer = vi.fn(() => new Subject());
    listItems = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              {
                path: 'customers',
                data: { tab: { label: 'Customers', icon: 'customers', order: 3 } },
                children: CUSTOMERS_ROUTES,
              },
            ],
          },
        ]),
        {
          provide: CustomersClient,
          useValue: {
            listCustomers: () => of({ items: listItems, archivedCount: listItems.length }),
            getCustomer,
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  function header(): HTMLElement {
    return harness.routeNativeElement!.querySelector<HTMLElement>('app-screen-header')!;
  }

  it('opens the Archived customers screen at /customers/archived, not a card with the id "archived", with ‹ Customers, its title and the bell', async () => {
    await harness.navigateByUrl('/customers/archived');
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('app-archived-customers-page')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('app-customer-page')).toBeNull();
    expect(getCustomer).not.toHaveBeenCalled();
    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Archived customers');
    expect(header().querySelector('button[aria-label="Back to Customers"]')).not.toBeNull();
    expect(header().querySelector('button.bell')).not.toBeNull();
  });

  // BUG-019 (developer decision): a card opened from Archived customers says where its back goes.
  it('a card opened from a row of Archived customers says "‹ Archived", while it loads and once it is there', async () => {
    listItems = [ARCHIVED_ANA];
    const answer = new Subject<CustomerResponse>();
    getCustomer.mockReturnValue(answer);
    await harness.navigateByUrl('/customers/archived');
    harness.detectChanges();

    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('a.link')!.click();
    // The card stays loading (the answer is held back), so wait for the navigation, not for a stable app.
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('app-customer-page')).not.toBeNull();
    expect(
      header().querySelector('button[aria-label="Back to Archived"]'),
      'loading',
    ).not.toBeNull();
    expect(header().querySelector('button[aria-label="Back to Customers"]')).toBeNull();

    answer.next(archivedCard());
    answer.complete();
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      harness.detectChanges();
    }

    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Ana Ruiz');
    expect(
      header().querySelector('button[aria-label="Back to Archived"]'),
      'loaded',
    ).not.toBeNull();
  });

  it('a card opened with the Archived return target says "‹ Archived"; with none, "‹ Customers"', async () => {
    await TestBed.inject(Router).navigateByUrl('/customers/id-ana', {
      state: returnStateOf({ label: 'Archived', url: '/customers/archived' }),
    });
    harness.detectChanges();
    expect(header().querySelector('button[aria-label="Back to Archived"]')).not.toBeNull();

    await harness.navigateByUrl('/customers/id-jose');
    harness.detectChanges();
    expect(header().querySelector('button[aria-label="Back to Customers"]')).not.toBeNull();
    expect(header().querySelector('button[aria-label="Back to Archived"]')).toBeNull();
  });

  it('still opens a card for any other id', async () => {
    await harness.navigateByUrl('/customers/0192f3a4');
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('app-customer-page')).not.toBeNull();
    expect(getCustomer).toHaveBeenCalledWith('0192f3a4');
  });

  it('declares the pages', () => {
    expect(CUSTOMERS_ROUTES.map((route) => [route.path, route.component])).toEqual([
      ['', CUSTOMERS_ROUTES[0].component],
      ['archived', ArchivedCustomersPage],
      [':id', CustomerPage],
    ]);
  });
});
