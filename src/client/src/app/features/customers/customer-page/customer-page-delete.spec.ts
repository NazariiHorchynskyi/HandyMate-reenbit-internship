import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { CustomerResponse, CustomersClient } from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerPage } from './customer-page';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

function linda(overrides: Partial<CustomerResponse> = {}): CustomerResponse {
  return {
    id: ID,
    name: 'Linda Carter',
    email: 'linda@example.com',
    phones: [],
    addresses: [],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    version: 2,
    archivedAt: undefined,
    canBeDeleted: true,
    ...overrides,
  };
}

function failed(status: number, code: string): Observable<never> {
  return throwError(() => ({ type: 't', title: 'x', status, code }));
}

@Component({
  selector: 'app-customers-stub',
  template: 'The list',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class CustomersStub {}

@Component({
  selector: 'app-home-stub',
  template: 'Home',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HomeStub {}

/** The card around a delete from its Edit sheet, and when the sheet finds the Customer gone (Story 2.3, Design Note 2.3-T6). */
describe('CustomerPage: Delete customer', () => {
  let getCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let updateCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let archiveCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let deleteCustomer: Mock<(id: string) => Observable<void>>;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    getCustomer = vi.fn(() => of(linda()));
    updateCustomer = vi.fn();
    archiveCustomer = vi.fn();
    deleteCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'home', component: HomeStub },
          { path: 'customers', component: CustomersStub },
          { path: 'customers/:id', component: CustomerPage },
        ]),
        {
          provide: CustomersClient,
          useValue: { getCustomer, updateCustomer, archiveCustomer, deleteCustomer },
        },
        { provide: APP_HISTORY, useValue: { back: vi.fn(), backTo: vi.fn() } },
        ToastService,
      ],
    });
    harness = await RouterTestingHarness.create();
    // The harness does not start the app, so the router hears a browser Back only when told to.
    TestBed.inject(Router).setUpLocationChangeListener();
    await harness.navigateByUrl('/home');
    await harness.navigateByUrl(`/customers/${ID}`);
    await settle();
    await edit();
  });

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function edit(): Promise<void> {
    TestBed.inject(ScreenHeaderService).action()!.run();
    await settle();
  }

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function form(): HTMLElement | null {
    return root().querySelector('app-customer-form');
  }

  function deleteButton(): HTMLButtonElement | null {
    return root().querySelector('.delete-button');
  }

  function nameField(): HTMLInputElement {
    return root().querySelector<HTMLInputElement>('#customer-name')!;
  }

  async function type(value: string): Promise<void> {
    nameField().value = value;
    nameField().dispatchEvent(new Event('input'));
    await settle();
  }

  async function tap(container: Element, text: string): Promise<void> {
    const button = [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (each) => each.textContent?.trim() === text,
    );
    expect(button, `the button "${text}"`).toBeDefined();
    button!.click();
    await settle();
  }

  /** The button of the sheet, then the action of its confirm dialog: Delete, or the same words for Archive customer. */
  async function confirm(action: 'Delete customer' | 'Archive customer'): Promise<void> {
    await tap(root().querySelector('app-customer-actions')!, action);
    await tap(
      root().querySelector('[role="alertdialog"]')!,
      action === 'Delete customer' ? 'Delete' : action,
    );
  }

  /** The form is closed and the card says the Customer is gone, with the focus there and no Edit. */
  function expectGone(): void {
    expect(form()).toBeNull();
    const message = root().querySelector('.message');
    expect(message?.textContent?.trim()).toBe('This customer no longer exists.');
    expect(document.activeElement).toBe(message);
    expect(TestBed.inject(ScreenHeaderService).action()).toBeNull();
    expect(TestBed.inject(Router).url).toBe(`/customers/${ID}`);
    expect(TestBed.inject(ToastService).toast()).toBeNull();
  }

  it('opens the Customers list in place of the card, with no toast, so Back does not come back to it', async () => {
    deleteCustomer.mockReturnValue(of(undefined));

    await confirm('Delete customer');

    expect(deleteCustomer).toHaveBeenCalledExactlyOnceWith(ID);
    expect(TestBed.inject(Router).url).toBe('/customers');
    expect(root().textContent).toContain('The list');
    expect(TestBed.inject(ToastService).toast()).toBeNull();

    TestBed.inject(Location).back();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/home');
  });

  it.each([
    ['is refused', () => Promise.resolve(false)],
    ['fails', () => Promise.reject(new Error('The list did not load.'))],
  ])('says the Customer is gone when opening the list %s', async (_, navigate) => {
    deleteCustomer.mockReturnValue(of(undefined));
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockImplementation(navigate);

    await confirm('Delete customer');

    expectGone();
  });

  it.each([
    ['is refused', () => Promise.resolve(false)],
    ['fails', () => Promise.reject(new Error('The list did not load.'))],
  ])('shows the Customer archived when opening the list after Archive %s', async (_, navigate) => {
    archiveCustomer.mockReturnValue(
      of(linda({ version: 3, archivedAt: '2026-12-17T10:00:00Z', canBeDeleted: false })),
    );
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockImplementation(navigate);

    await confirm('Archive customer');

    expect(form()).toBeNull();
    expect(root().textContent).toContain('This customer is archived.');
    expect(TestBed.inject(ScreenHeaderService).action()).toBeNull();
    expect(document.activeElement).toBe(root().querySelector('.banner-neutral'));
  });

  it('closes the sheet and says the Customer is gone when they were already deleted on another device', async () => {
    deleteCustomer.mockReturnValue(failed(404, 'resource.not_found'));

    await confirm('Delete customer');

    expectGone();
  });

  it('does the same when Archive finds the Customer gone, dropping what was typed', async () => {
    await type('Typed Name');
    archiveCustomer.mockReturnValue(failed(404, 'resource.not_found'));

    await confirm('Archive customer');

    expectGone();
  });

  it('does the same when Save finds the Customer gone, dropping what was typed', async () => {
    await type('Typed Name');
    updateCustomer.mockReturnValue(failed(404, 'resource.not_found'));

    await tap(form()!, 'Save');

    expectGone();
  });

  it('stays on the card with what was typed when a Job was added meanwhile; the next Edit shows the Customer as read again, with no Delete', async () => {
    await type('Typed Name');
    deleteCustomer.mockReturnValue(failed(409, 'customer.cannot_be_deleted'));
    getCustomer.mockReturnValue(
      of(linda({ name: 'Linda Renamed', version: 3, canBeDeleted: false })),
    );

    await confirm('Delete customer');

    expect(TestBed.inject(Router).url).toBe(`/customers/${ID}`);
    expect(form()).not.toBeNull();
    expect(nameField().value).toBe('Typed Name');
    expect(getCustomer).toHaveBeenCalledTimes(2);
    expect(TestBed.inject(ToastService).toast()).toBeNull();

    await tap(form()!, 'Cancel');
    await tap(root().querySelector('[role="alertdialog"]')!, 'Discard');
    expect(form()).toBeNull();
    expect(TestBed.inject(ScreenHeaderService).title()).toBe('Linda Renamed');

    await edit();
    expect(nameField().value).toBe('Linda Renamed');
    expect(deleteButton()).toBeNull();
    expect(getCustomer).toHaveBeenCalledTimes(2);
  });

  it('the next Edit has no Delete also when the Customer could not be read again', async () => {
    deleteCustomer.mockReturnValue(failed(409, 'customer.cannot_be_deleted'));
    getCustomer.mockReturnValue(failed(500, 'server.unexpected'));
    await confirm('Delete customer');

    await tap(form()!, 'Cancel');
    await edit();

    expect(form()).not.toBeNull();
    expect(deleteButton()).toBeNull();
  });

  it('closing the sheet of a Customer archived on another device puts the focus on the banner that says so', async () => {
    deleteCustomer.mockReturnValue(failed(409, 'customer.cannot_be_deleted'));
    getCustomer.mockReturnValue(
      of(linda({ version: 3, archivedAt: '2026-12-17T10:00:00Z', canBeDeleted: false })),
    );
    await confirm('Delete customer');

    await tap(form()!, 'Cancel');

    expect(document.activeElement).toBe(root().querySelector('.banner-neutral'));
  });

  it('a save after a refused delete wins over the Customer read before it', async () => {
    deleteCustomer.mockReturnValue(failed(409, 'customer.cannot_be_deleted'));
    getCustomer.mockReturnValue(of(linda({ canBeDeleted: false })));
    await confirm('Delete customer');
    await type('Typed Name');
    updateCustomer.mockReturnValue(
      of(linda({ name: 'Typed Name', version: 3, canBeDeleted: false })),
    );

    await tap(form()!, 'Save');

    expect(form()).toBeNull();
    expect(TestBed.inject(ScreenHeaderService).title()).toBe('Typed Name');
  });

  it('a Reload after a refused delete wins over the Customer read before it', async () => {
    deleteCustomer.mockReturnValue(failed(409, 'customer.cannot_be_deleted'));
    getCustomer.mockReturnValue(
      of(linda({ name: 'Second Name', version: 3, canBeDeleted: false })),
    );
    await confirm('Delete customer');
    updateCustomer.mockReturnValue(failed(409, 'resource.changed_elsewhere'));
    getCustomer.mockReturnValue(of(linda({ name: 'Third Name', version: 4, canBeDeleted: false })));
    await tap(form()!, 'Save');
    await tap(form()!, 'Reload');

    await tap(form()!, 'Cancel');

    expect(form()).toBeNull();
    expect(TestBed.inject(ScreenHeaderService).title()).toBe('Third Name');
  });

  describe('then the card of another Customer', () => {
    const OTHER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4f';

    async function openOther(): Promise<void> {
      getCustomer.mockReturnValue(of(linda({ id: OTHER_ID, name: 'Ana Ruiz' })));
      await harness.navigateByUrl(`/customers/${OTHER_ID}`);
      await settle();
    }

    it('does not get the Customer read again after a refused delete', async () => {
      deleteCustomer.mockReturnValue(failed(409, 'customer.cannot_be_deleted'));
      await confirm('Delete customer');

      await openOther();
      await edit();
      await tap(form()!, 'Cancel');

      expect(TestBed.inject(ScreenHeaderService).title()).toBe('Ana Ruiz');
    });

    it.each(['Delete customer', 'Archive customer'] as const)(
      'is left alone when the list did not open after %s of the one before',
      async (action) => {
        deleteCustomer.mockReturnValue(of(undefined));
        archiveCustomer.mockReturnValue(of(linda({ archivedAt: '2026-12-17T10:00:00Z' })));
        let refuse!: (opened: boolean) => void;
        const router = TestBed.inject(Router);
        const navigateByUrl = router.navigateByUrl.bind(router);
        vi.spyOn(router, 'navigateByUrl').mockImplementation((url, extras) =>
          url === '/customers'
            ? new Promise<boolean>((resolve) => (refuse = resolve))
            : navigateByUrl(url, extras),
        );
        await confirm(action);

        await openOther();
        refuse(false);
        await settle();

        expect(TestBed.inject(ScreenHeaderService).title()).toBe('Ana Ruiz');
        expect(TestBed.inject(ScreenHeaderService).action()).not.toBeNull();
        expect(root().textContent).not.toContain('This customer');
      },
    );

    it('is not gone with the one before', async () => {
      deleteCustomer.mockReturnValue(failed(404, 'resource.not_found'));
      await confirm('Delete customer');
      expectGone();

      await openOther();

      expect(root().textContent).not.toContain('This customer no longer exists.');
      expect(TestBed.inject(ScreenHeaderService).title()).toBe('Ana Ruiz');
      expect(TestBed.inject(ScreenHeaderService).action()).not.toBeNull();
    });
  });

  it('stays on the open sheet when the delete fails', async () => {
    deleteCustomer.mockReturnValue(failed(500, 'server.unexpected'));

    await confirm('Delete customer');

    expect(TestBed.inject(Router).url).toBe(`/customers/${ID}`);
    expect(form()).not.toBeNull();
    expect(deleteButton()).not.toBeNull();
  });
});
