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
    ...overrides,
  };
}

describe('CustomerPage (the temporary card of 2.1-T3)', () => {
  let fixture: ComponentFixture<CustomerPage>;
  let getCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;
  let params: BehaviorSubject<ParamMap>;

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(selector: string): string | undefined {
    return root().querySelector(selector)?.textContent?.trim();
  }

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

  it('reads the Customer of the route and shows its name and Edit', async () => {
    getCustomer.mockReturnValue(of(customer()));

    await create();

    expect(getCustomer).toHaveBeenCalledWith(ID);
    expect(text('.name')).toBe('Ana Ruiz');
    expect(text('.primary')).toBe('Edit');
    expect(root().querySelector('app-customer-form')).toBeNull();
  });

  it('is busy while the Customer loads', async () => {
    getCustomer.mockReturnValue(new Subject<CustomerResponse>());

    await create(false);

    expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
    expect(root().querySelector('.name')).toBeNull();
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
    expect(text('.name')).toBe('Ana Ruiz');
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
    expect(root().querySelector('.primary')).toBeNull();
  });

  it('opens the form filled in for Edit, and a saved Customer closes it and shows the new data', async () => {
    getCustomer.mockReturnValue(of(customer()));
    await create();

    root().querySelector<HTMLButtonElement>('.primary')!.click();
    fixture.detectChanges();

    const form = fixture.debugElement.query(By.directive(CustomerForm));
    expect(form).not.toBeNull();
    expect((form.componentInstance as CustomerForm).customer()?.version).toBe(2);

    (form.componentInstance as CustomerForm).saved.emit(
      customer({ name: 'Ana Ruiz-Lopez', version: 3 }),
    );
    fixture.detectChanges();

    expect(root().querySelector('app-customer-form')).toBeNull();
    expect(text('.name')).toBe('Ana Ruiz-Lopez');
  });

  it('closes the Edit sheet when the route moves to another Customer, instead of reopening it empty', async () => {
    const other = customer({ id: 'other-id', name: 'Linda Carter', version: 0 });
    getCustomer.mockImplementation((id: string) => of(id === ID ? customer() : other));
    await create();
    root().querySelector<HTMLButtonElement>('.primary')!.click();
    fixture.detectChanges();
    expect(root().querySelector('app-customer-form')).not.toBeNull();

    // "Open existing customer" in the sheet is a link to the other Customer's card: the same page, a new id.
    params.next(convertToParamMap({ id: 'other-id' }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getCustomer).toHaveBeenLastCalledWith('other-id');
    expect(root().querySelector('app-customer-form')).toBeNull();
    expect(text('.name')).toBe('Linda Carter');
  });

  it('closes the form without saving when it asks to close', async () => {
    getCustomer.mockReturnValue(of(customer()));
    await create();
    root().querySelector<HTMLButtonElement>('.primary')!.click();
    fixture.detectChanges();

    fixture.debugElement.query(By.directive(CustomerForm)).componentInstance.closed.emit();
    fixture.detectChanges();

    expect(root().querySelector('app-customer-form')).toBeNull();
    expect(text('.name')).toBe('Ana Ruiz');
  });
});
