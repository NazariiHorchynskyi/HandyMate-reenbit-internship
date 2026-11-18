import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { CustomersClient } from '../../api/generated/api-client';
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

describe('CUSTOMERS_ROUTES', () => {
  let harness: RouterTestingHarness;
  let getCustomer: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    getCustomer = vi.fn(() => new Subject());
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
          useValue: { listCustomers: () => of({ items: [], archivedCount: 0 }), getCustomer },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  function header(): HTMLElement {
    return harness.routeNativeElement!.querySelector<HTMLElement>('app-screen-header')!;
  }

  it('opens the Archived customers screen at /customers/archived, not a card with the id "archived", with Back, its title and the bell', async () => {
    await harness.navigateByUrl('/customers/archived');
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('app-archived-customers-page')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('app-customer-page')).toBeNull();
    expect(getCustomer).not.toHaveBeenCalled();
    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Archived customers');
    expect(header().querySelector('button.back')).not.toBeNull();
    expect(header().querySelector('button.bell')).not.toBeNull();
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
