import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  CustomerAddressLabel,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerForm } from '../customer-form/customer-form';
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
    ...overrides,
  };
}

describe('CustomerPage (the Customer card of 2.1-T4)', () => {
  let fixture: ComponentFixture<CustomerPage>;
  let getCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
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
        { provide: CustomersClient, useValue: { getCustomer, updateCustomer: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: ID }) },
            paramMap: params,
          },
        },
        ToastService,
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
    expect(text('app-banner')).toContain("Couldn't load. Check your signal and try again.");

    getCustomer.mockReturnValue(of(customer()));
    root().querySelector<HTMLButtonElement>('app-banner button')!.click();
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
    const back = root().querySelector<HTMLAnchorElement>('.back')!;
    expect(back.textContent?.trim()).toBe('Back to Customers');
    expect(back.getAttribute('href')).toBe('/customers');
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

  it('hides a block that has nothing to show', async () => {
    getCustomer.mockReturnValue(
      of(customer({ phones: [], addresses: [], privateNotes: undefined })),
    );
    await create();

    expect(root().querySelectorAll('.block').length).toBe(1);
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
});
