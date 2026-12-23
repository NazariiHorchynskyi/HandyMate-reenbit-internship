import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  RouterOutlet,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  CustomerAddressLabel,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import {
  HEADER_ACTION_ID,
  ScreenHeaderService,
} from '../../../layout/provider-shell/screen-header/screen-header.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerForm } from '../../../shared/customers/customer-form/customer-form';
import { CustomerPage } from './customer-page';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

function customer(overrides: Partial<CustomerResponse> = {}): CustomerResponse {
  return {
    id: ID,
    name: 'Ana Ruiz',
    email: 'ana@example.com',
    phones: ['5552345678'],
    addresses: [{ text: '12 Oak St', label: CustomerAddressLabel.Home, otherLabel: undefined }],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    version: 2,
    archivedAt: undefined,
    canBeDeleted: true,
    ...overrides,
  };
}

describe('CustomerPage (the Customer card of 2.1-T4)', () => {
  let fixture: ComponentFixture<CustomerPage>;
  let getCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let restoreCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let params: BehaviorSubject<ParamMap>;

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(selector: string): string | undefined {
    return root().querySelector(selector)?.textContent?.trim();
  }

  function header(): ScreenHeaderService {
    return TestBed.inject(ScreenHeaderService);
  }

  /** What the screen header shows: the name and Edit are given to it by the page. */
  function openEdit(): void {
    header().action()!.run();
    fixture.detectChanges();
  }

  afterEach(() => vi.useRealTimers());

  async function create(settle = true): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: CustomersClient,
          useValue: { getCustomer, restoreCustomer, updateCustomer: vi.fn() },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: ID }) },
            paramMap: params,
          },
        },
        ToastService,
        {
          provide: APP_HISTORY,
          useValue: { back: vi.fn(), backTo: vi.fn(() => Promise.resolve(true)) },
        },
      ],
    });
    fixture = TestBed.createComponent(CustomerPage);
    fixture.detectChanges();
    // A read that never answers keeps the fixture unstable, so that test does not wait.
    if (settle) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  }

  beforeEach(() => {
    getCustomer = vi.fn();
    restoreCustomer = vi.fn();
    params = new BehaviorSubject(convertToParamMap({ id: ID }));
  });

  it('is busy while the Customer loads', async () => {
    getCustomer.mockReturnValue(new Subject<CustomerResponse>());

    await create(false);

    expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
    expect(header().title()).toBeNull();
  });

  it('shows no skeleton for the first 300 ms of a load and the skeleton after', async () => {
    vi.useFakeTimers();
    getCustomer.mockReturnValue(new Subject<CustomerResponse>());
    await create(false);

    vi.advanceTimersByTime(299);
    fixture.detectChanges();
    expect(root().querySelector('.skeleton')).toBeNull();

    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(root().querySelector('.skeleton')).not.toBeNull();
  });

  it('says "Couldn\'t load" with Try again when the read fails, and Try again reads it again', async () => {
    getCustomer.mockReturnValue(throwError(() => new SwaggerException('x', 0, '', {}, null)));
    await create();
    expect(text('app-load-error')).toContain("Couldn't load.");
    expect(text('app-load-error')).toContain('Check your signal and try again.');
    expect(root().querySelector('app-banner')).toBeNull();
    expect(root().querySelectorAll('[role="alert"]')).toHaveLength(1);

    getCustomer.mockReturnValue(of(customer()));
    root().querySelector<HTMLButtonElement>('app-load-error button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getCustomer).toHaveBeenCalledTimes(2);
    expect(header().title()).toBe('Ana Ruiz');
  });

  it('says the Customer no longer exists, with a way back, on a 404', async () => {
    getCustomer.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 404,
        code: ApiProblemDetailsCode.Resource_not_found,
      })),
    );

    await create();

    expect(text('.message')).toBe('This customer no longer exists.');
    // BUG-019: the header's back leads away; the page has no second "Back to Customers".
    expect(root().querySelector('a, .back')).toBeNull();
    expect(header().action()).toBeNull();
  });

  it('shows every block of the card, each phone as a link, and hides an empty block', async () => {
    getCustomer.mockReturnValue(
      of(
        customer({
          phones: ['5552345678', '5559876543'],
          addresses: [
            { text: '12 Oak St', label: CustomerAddressLabel.Home, otherLabel: undefined },
            { text: '9 Pine Ct', label: CustomerAddressLabel.Other, otherLabel: 'Lake house' },
          ],
          onSiteContactName: 'Tom',
          onSiteContactPhone: '5558801200',
          privateNotes: 'Gate code 4412.\nBig dog.',
        }),
      ),
    );
    await create();

    const hrefs = [...root().querySelectorAll('a.row')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('tel:+15552345678');
    expect(hrefs).toContain('tel:+15558801200');
    expect(hrefs.length).toBe(3);
    expect(root().textContent).toContain('12 Oak St');
    expect(root().textContent).toContain('(555) 234-5678');
    expect(root().textContent).toContain('Lake house');
    expect(root().textContent).toContain('ana@example.com');
    expect(root().textContent).toContain('Tom');
    expect(text('.notes')).toBe('Gate code 4412.\nBig dog.');
  });

  // BUG-064: the heading is "Notes", and the lock line is a caption under the card, as under the Profit.
  it('shows the Notes under the heading "Notes", and "Only you see these notes." under the card, not in it', async () => {
    getCustomer.mockReturnValue(of(customer({ privateNotes: 'Gate code 4412.' })));
    await create();

    expect(text('#notes-label')).toBe('Notes');
    expect(root().querySelector('#notes-label app-icon')).toBeNull();
    const card = root().querySelector('.notes')!.closest('.block')!;
    const line = root().querySelector('app-lock-line')!;
    expect(line.textContent?.trim()).toBe('Only you see these notes.');
    expect(card.contains(line)).toBe(false);
    // The region's name for a screen reader says that the notes are private.
    const name = card
      .getAttribute('aria-labelledby')!
      .split(' ')
      .map((id) => text(`#${id}`));
    expect(name).toEqual(['Notes', 'Only you see these notes.']);
    expect(card.nextElementSibling).toBe(line);
    const marginUnder = (element: Element) =>
      getComputedStyle(element).getPropertyValue('margin-block-end');
    expect(marginUnder(card), '8 px between the card and the line').toBe('var(--spacing-2)');
    expect(marginUnder(line), 'under the line').toBe('var(--spacing-3)');
  });

  it('hides a block that has nothing to show', async () => {
    getCustomer.mockReturnValue(
      of(customer({ phones: [], addresses: [], privateNotes: undefined })),
    );
    await create();

    expect(root().querySelectorAll('.block').length).toBe(1);
    expect(root().querySelector('app-lock-line')).toBeNull();
    expect(text('.block')).toContain('ana@example.com');
  });

  it('shows a note with markup as text', async () => {
    getCustomer.mockReturnValue(of(customer({ privateNotes: '<script>x</script><b>hi</b>' })));
    await create();

    expect(text('.notes')).toBe('<script>x</script><b>hi</b>');
    expect(root().querySelector('.notes b')).toBeNull();
  });

  it('reads the Customer of the route and gives its name and Edit to the header; Edit opens the form filled in, a saved Customer closes it and shows the new data, and closing without saving keeps the card', async () => {
    getCustomer.mockReturnValue(of(customer()));
    await create();

    expect(getCustomer).toHaveBeenCalledWith(ID);
    expect(header().title()).toBe('Ana Ruiz');
    expect(header().action()?.label).toBe('Edit');
    expect(root().querySelector('app-customer-form')).toBeNull();

    openEdit();
    const form = fixture.debugElement.query(By.directive(CustomerForm));
    expect((form.componentInstance as CustomerForm).customer()?.version).toBe(2);

    (form.componentInstance as CustomerForm).saved.emit(
      customer({ name: 'Ana Ruiz-Lopez', version: 3 }),
    );
    fixture.detectChanges();

    expect(root().querySelector('app-customer-form')).toBeNull();
    expect(header().title()).toBe('Ana Ruiz-Lopez');

    openEdit();
    fixture.debugElement.query(By.directive(CustomerForm)).componentInstance.closed.emit();
    fixture.detectChanges();

    expect(root().querySelector('app-customer-form')).toBeNull();
    expect(header().title()).toBe('Ana Ruiz-Lopez');
  });

  it('closes the Edit sheet when the route moves to another Customer, instead of reopening it empty', async () => {
    const other = customer({ id: 'other-id', name: 'Linda Carter', version: 0 });
    getCustomer.mockImplementation((id: string) => of(id === ID ? customer() : other));
    await create();
    openEdit();
    expect(root().querySelector('app-customer-form')).not.toBeNull();

    params.next(convertToParamMap({ id: 'other-id' }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getCustomer).toHaveBeenLastCalledWith('other-id');
    expect(root().querySelector('app-customer-form')).toBeNull();
    expect(header().title()).toBe('Linda Carter');
  });

  describe('Archive and Restore', () => {
    const ARCHIVED_AT = '2026-11-18T10:00:00Z';

    function neutralBanner(): HTMLElement | null {
      return root().querySelector('app-banner.banner-neutral');
    }

    function dangerBanner(): HTMLElement | null {
      return root().querySelector('app-banner.banner-danger');
    }

    async function settle(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    async function tap(button: HTMLButtonElement | null | undefined): Promise<void> {
      button!.click();
      await settle();
    }

    it('after an archive, opens the Customers list in place of the card, with no toast', async () => {
      getCustomer.mockReturnValue(of(customer()));
      await create();
      const navigateByUrl = vi
        .spyOn(TestBed.inject(Router), 'navigateByUrl')
        .mockResolvedValue(true);
      openEdit();

      (
        fixture.debugElement.query(By.directive(CustomerForm)).componentInstance as CustomerForm
      ).archived.emit(customer({ archivedAt: ARCHIVED_AT, version: 3 }));

      expect(TestBed.inject(ToastService).toast()).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/customers', { replaceUrl: true });
    });

    it('shows an archived Customer read-only: no Edit (the bell instead), the neutral banner with the archive icon and Restore, and the phones still to call', async () => {
      getCustomer.mockReturnValue(of(customer({ archivedAt: ARCHIVED_AT })));
      await create();

      expect(header().title()).toBe('Ana Ruiz');
      expect(header().action()).toBeNull();
      const banner = neutralBanner()!;
      expect(banner.querySelector('.text')?.textContent?.trim()).toBe('This customer is archived.');
      expect(banner.querySelector('button')?.textContent?.trim()).toBe('Restore');
      expect(banner.getAttribute('role')).toBe('status');
      expect(banner.compareDocumentPosition(root().querySelector('.block')!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(root().querySelector('a.row')?.getAttribute('href')).toBe('tel:+15552345678');
    });

    it('an active Customer has no archived banner', async () => {
      getCustomer.mockReturnValue(of(customer()));
      await create();

      expect(neutralBanner()).toBeNull();
      expect(header().action()?.label).toBe('Edit');
    });

    it('Restore shows a spinner while on its way, sends nothing more, then takes the answer: the banner goes, Edit comes back, and the toast names the Customer', async () => {
      getCustomer.mockReturnValue(of(customer({ archivedAt: ARCHIVED_AT })));
      await create();
      const answer = new Subject<CustomerResponse>();
      restoreCustomer.mockReturnValue(answer);

      await tap(neutralBanner()!.querySelector('button'));

      const restore = neutralBanner()!.querySelector('button')!;
      expect(restoreCustomer).toHaveBeenCalledExactlyOnceWith(ID);
      expect(restore.getAttribute('aria-busy')).toBe('true');
      expect(restore.querySelector('app-spinner')).not.toBeNull();
      restore.click();
      expect(restoreCustomer).toHaveBeenCalledTimes(1);

      answer.next(customer({ version: 4 }));
      answer.complete();
      await settle();

      expect(neutralBanner()).toBeNull();
      expect(header().action()?.label).toBe('Edit');
      expect(TestBed.inject(ToastService).toast()?.message).toBe('Ana Ruiz restored.');
      expect(getCustomer).toHaveBeenCalledTimes(1);
    });

    it('on no connection keeps the card archived and shows the danger banner above with Try again, which restores again', async () => {
      getCustomer.mockReturnValue(of(customer({ archivedAt: ARCHIVED_AT })));
      await create();
      restoreCustomer
        .mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)))
        .mockReturnValueOnce(of(customer({ version: 4 })));

      await tap(neutralBanner()!.querySelector('button'));

      const failure = dangerBanner()!;
      expect(failure.querySelector('.text')?.textContent?.trim()).toBe(
        "Couldn't save. Check your signal and try again.",
      );
      expect(failure.getAttribute('role')).toBe('alert');
      expect(document.activeElement).toBe(failure);
      expect(failure.compareDocumentPosition(neutralBanner()!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(header().action()).toBeNull();
      expect(TestBed.inject(ToastService).toast()).toBeNull();

      await tap(failure.querySelector('button'));

      expect(restoreCustomer).toHaveBeenCalledTimes(2);
      expect(dangerBanner()).toBeNull();
      expect(neutralBanner()).toBeNull();
      expect(header().action()?.label).toBe('Edit');
    });

    it('on a 429 shows the text of the code with Try again, which restores again', async () => {
      getCustomer.mockReturnValue(of(customer({ archivedAt: ARCHIVED_AT })));
      await create();
      restoreCustomer
        .mockReturnValueOnce(
          throwError(() => ({ type: 't', title: 'x', status: 429, code: 'rate_limit.exceeded' })),
        )
        .mockReturnValueOnce(of(customer({ version: 4 })));

      await tap(neutralBanner()!.querySelector('button'));

      const failure = dangerBanner()!;
      expect(failure.querySelector('.text')?.textContent?.trim()).toBe(
        'Too many attempts. Please wait a few minutes and try again.',
      );
      await tap(failure.querySelector('button'));

      expect(restoreCustomer).toHaveBeenCalledTimes(2);
      expect(dangerBanner()).toBeNull();
      expect(header().action()?.label).toBe('Edit');
    });

    it('on a 409 reads the card again', async () => {
      getCustomer
        .mockReturnValueOnce(of(customer({ archivedAt: ARCHIVED_AT })))
        .mockReturnValueOnce(of(customer({ version: 5 })));
      await create();
      restoreCustomer.mockReturnValue(
        throwError(() => ({
          type: 't',
          title: 'x',
          status: 409,
          code: 'resource.changed_elsewhere',
        })),
      );

      await tap(neutralBanner()!.querySelector('button'));

      expect(getCustomer).toHaveBeenCalledTimes(2);
      expect(dangerBanner()).toBeNull();
      expect(neutralBanner()).toBeNull();
    });

    it('drops a restore answer that arrives after the route moved to another Customer', async () => {
      const other = customer({ id: 'other-id', name: 'Linda Carter', version: 0 });
      getCustomer.mockImplementation((id: string) =>
        of(id === ID ? customer({ archivedAt: ARCHIVED_AT }) : other),
      );
      await create();
      const answer = new Subject<CustomerResponse>();
      restoreCustomer.mockReturnValue(answer);

      await tap(neutralBanner()!.querySelector('button'));
      params.next(convertToParamMap({ id: 'other-id' }));
      await settle();

      answer.next(customer({ version: 4 }));
      answer.complete();
      await settle();

      expect(header().title()).toBe('Linda Carter');
      expect(TestBed.inject(ToastService).toast()).toBeNull();
      expect(dangerBanner()).toBeNull();
    });

    it('on a 404 shows that the Customer no longer exists', async () => {
      getCustomer.mockReturnValue(of(customer({ archivedAt: ARCHIVED_AT })));
      await create();
      restoreCustomer.mockReturnValue(
        throwError(() => ({ type: 't', title: 'x', status: 404, code: 'resource.not_found' })),
      );

      await tap(neutralBanner()!.querySelector('button'));

      expect(text('.message')).toBe('This customer no longer exists.');
      expect(document.activeElement).toBe(root().querySelector('.message'));
      expect(header().action()).toBeNull();
      expect(header().title()).toBeNull();
    });
  });
});

/** Stands in for `ProviderShell`: the screen header over the screen. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [
    AppHistoryService,
    ToastService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
  ],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

describe('CustomerPage with the screen header', () => {
  it('after a successful restore moves the focus to Edit in the header', async () => {
    const restoreCustomer = vi.fn(() => of(customer({ version: 4 })));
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
                children: [{ path: ':id', title: 'Customer', component: CustomerPage }],
              },
            ],
          },
        ]),
        {
          provide: CustomersClient,
          useValue: {
            getCustomer: () => of(customer({ archivedAt: '2026-11-18T10:00:00Z' })),
            restoreCustomer,
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/customers/${ID}`);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(document.getElementById(HEADER_ACTION_ID)).toBeNull();

    root.querySelector<HTMLButtonElement>('app-banner.banner-neutral button')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(restoreCustomer).toHaveBeenCalledWith(ID);
    const edit = document.getElementById(HEADER_ACTION_ID);
    expect(edit?.textContent?.trim()).toBe('Edit');
    expect(document.activeElement).toBe(edit);
  });
});
