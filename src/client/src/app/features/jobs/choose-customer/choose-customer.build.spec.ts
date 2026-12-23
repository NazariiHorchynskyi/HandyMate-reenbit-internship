import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  CustomerAddressLabel,
  CustomerListItemResponse,
  CustomerListResponse,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ChooseCustomer, ChosenCustomer } from './choose-customer';

/*
 * What 3.2-T2c built beyond the 3.2-T2b contract (`choose-customer.spec.ts`, which only its review may change):
 * Choose {name} for a Customer that is not in the loaded list, Esc on the screen and the focus (Design Note 3.2-T2c,
 * 4.4 and 4.6). The client is stubbed, so each test decides every answer.
 */

const ANA: CustomerListItemResponse = {
  id: 'id-ana',
  name: 'Ana Ruiz',
  email: 'ana.r@example.com',
  phones: ['5552345678'],
  firstAddress: '12 Oak St, Austin, TX',
};

/** An archived Customer: not in the list, read with `GET /api/customers/{id}`. */
const OLD: CustomerResponse = {
  id: 'id-old',
  name: 'Ola Dunn',
  email: 'ola@example.com',
  phones: ['5559876543'],
  addresses: [{ text: '3 Pine Rd', label: CustomerAddressLabel.Home, otherLabel: undefined }],
  onSiteContactName: undefined,
  onSiteContactPhone: undefined,
  privateNotes: undefined,
  version: 2,
  archivedAt: '2026-11-01T00:00:00Z',
  canBeDeleted: false,
};

const DUPLICATE_OLD = {
  type: 't',
  title: 'x',
  status: 409,
  code: 'customer.duplicate_phone',
  duplicate: { id: OLD.id, name: OLD.name },
};

describe('ChooseCustomer (3.2-T2c)', () => {
  let fixture: ComponentFixture<ChooseCustomer>;
  let getCustomer: ReturnType<typeof vi.fn>;
  let createCustomer: ReturnType<typeof vi.fn>;
  let chosen: ChosenCustomer[];
  let closed: number;

  function create(list: Observable<CustomerListResponse>): void {
    getCustomer = vi.fn();
    createCustomer = vi.fn(() => throwError(() => DUPLICATE_OLD));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ToastService,
        {
          provide: CustomersClient,
          useValue: {
            listCustomers: () => list,
            createCustomer,
            getCustomer,
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ChooseCustomer);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    chosen = [];
    closed = 0;
    fixture.componentInstance.chosen.subscribe((customer) => chosen.push(customer));
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.detectChanges();
  }

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  function button(text: string): HTMLButtonElement {
    const found = [...root().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`No button "${text}"`);
    }
    return found;
  }

  async function type(selector: string, value: string): Promise<void> {
    const input = root().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  /** Opens Add customer, types a phone another Customer has, and saves: the duplicate banner names Ola Dunn. */
  async function reachDuplicate(): Promise<void> {
    button('Add customer').click();
    await settle();
    await type('#customer-name', 'Lin Tran');
    await type('#customer-email', 'lin@example.com');
    await type('#customer-phone-1', '(555) 987-6543');
    button('Save').click();
    await settle();
  }

  function formShown(): boolean {
    return root().querySelector('app-customer-form') !== null;
  }

  it('reads a duplicate that is not in the list and chooses it with every Address', async () => {
    create(of({ items: [ANA], archivedCount: 1 }));
    await settle();
    getCustomer.mockReturnValue(of(OLD));
    await reachDuplicate();

    button(`Choose ${OLD.name}`).click();
    await settle();

    expect(getCustomer).toHaveBeenCalledExactlyOnceWith(OLD.id);
    expect(chosen).toEqual([
      {
        id: OLD.id,
        name: OLD.name,
        email: OLD.email,
        phones: OLD.phones,
        addresses: [{ text: '3 Pine Rd' }],
      },
    ]);
  });

  it('keeps the form open with a toast when the read fails, and a second tap while it is on its way reads nothing more', async () => {
    create(of({ items: [ANA], archivedCount: 1 }));
    await settle();
    const answer = new Subject<CustomerResponse>();
    getCustomer.mockReturnValue(answer);
    await reachDuplicate();

    button(`Choose ${OLD.name}`).click();
    button(`Choose ${OLD.name}`).click();
    await settle();
    expect(getCustomer).toHaveBeenCalledTimes(1);

    answer.error(new Error('no signal'));
    await settle();

    expect(chosen).toEqual([]);
    expect(formShown()).toBe(true);
    expect(TestBed.inject(ToastService).toast()?.message).toBe(
      "Couldn't load. Check your signal and try again.",
    );
    expect(TestBed.inject(ToastService).toast()?.kind, 'the amber "!"').toBe('no-signal');
  });

  // Review of #683: the duplicate may have been deleted on another device since the save that named it.
  it('takes the duplicate banner away when the read answers 404 resource.not_found, keeps what was typed and focuses Save, and the next Save makes a new Customer', async () => {
    create(of({ items: [ANA], archivedCount: 1 }));
    await settle();
    getCustomer.mockReturnValue(
      throwError(() => ({ type: 't', title: 'x', status: 404, code: 'resource.not_found' })),
    );
    await reachDuplicate();
    // Save anyway that failed on no signal: the banner stays, and the flag waits for the next save of these phones.
    createCustomer.mockReturnValueOnce(
      throwError(() => new SwaggerException('Network', 0, '', {}, null)),
    );
    button('Save anyway').click();
    await settle();
    expect(createCustomer.mock.calls[1][0]).toMatchObject({ saveAnyway: true });

    button(`Choose ${OLD.name}`).click();
    await settle();

    expect(getCustomer).toHaveBeenCalledExactlyOnceWith(OLD.id);
    expect(chosen).toEqual([]);
    expect(formShown()).toBe(true);
    expect(root().textContent).not.toContain(`Choose ${OLD.name}`);
    expect(root().textContent).not.toContain('Save anyway');
    expect(TestBed.inject(ToastService).toast()).toBeNull();
    expect(root().querySelector<HTMLInputElement>('#customer-name')?.value).toBe('Lin Tran');
    expect(root().querySelector<HTMLInputElement>('#customer-email')?.value).toBe(
      'lin@example.com',
    );
    expect(root().querySelector<HTMLInputElement>('#customer-phone-1')?.value).toBe(
      '(555) 987-6543',
    );
    expect(document.activeElement).toBe(button('Save'));

    createCustomer.mockReturnValueOnce(of({ ...OLD, id: 'id-lin', name: 'Lin Tran' }));
    button('Save').click();
    await settle();

    expect(createCustomer).toHaveBeenCalledTimes(3);
    expect(createCustomer.mock.calls[2][0]).toMatchObject({
      name: 'Lin Tran',
      phones: ['5559876543'],
    });
    expect(createCustomer.mock.calls[2][0].saveAnyway).toBeFalsy();
    expect(chosen.map((customer) => customer.id)).toEqual(['id-lin']);
  });

  it('keeps the duplicate banner and shows the toast on a 404 with no body: not the answer of the API', async () => {
    create(of({ items: [ANA], archivedCount: 1 }));
    await settle();
    getCustomer.mockReturnValue(
      throwError(() => new SwaggerException('Not found', 404, '', {}, null)),
    );
    await reachDuplicate();

    button(`Choose ${OLD.name}`).click();
    await settle();

    expect(chosen).toEqual([]);
    expect(button(`Choose ${OLD.name}`)).toBeTruthy();
    expect(button('Save anyway')).toBeTruthy();
    expect(TestBed.inject(ToastService).toast()?.message).toBe(
      "Couldn't load. Check your signal and try again.",
    );
  });

  it('reads the duplicate when the list failed to load, instead of failing on the missing list', async () => {
    create(throwError(() => new Error('no signal')));
    await settle();
    getCustomer.mockReturnValue(of(OLD));
    await reachDuplicate();

    button(`Choose ${OLD.name}`).click();
    await settle();

    expect(getCustomer).toHaveBeenCalledTimes(1);
    expect(chosen.map((customer) => customer.id)).toEqual([OLD.id]);
  });

  it('chooses nothing when the read answers after the form was discarded', async () => {
    create(of({ items: [ANA], archivedCount: 1 }));
    await settle();
    const answer = new Subject<CustomerResponse>();
    getCustomer.mockReturnValue(answer);
    await reachDuplicate();

    button(`Choose ${OLD.name}`).click();
    await settle();
    button('Cancel').click();
    await settle();
    const discard = [...(discardDialog(root())?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent?.trim() === 'Discard',
    );
    discard!.click();
    await settle();
    expect(formShown()).toBe(false);

    answer.next(OLD);
    answer.complete();
    await settle();

    expect(chosen).toEqual([]);
    expect(TestBed.inject(ToastService).toast()).toBeNull();
  });

  it('hands over no Address, not an empty one, for a Customer without one', async () => {
    create(of({ items: [{ ...ANA, firstAddress: undefined }], archivedCount: 0 }));
    await settle();

    root().querySelector<HTMLButtonElement>('app-choose-customer-row button')!.click();

    expect(chosen.map((customer) => customer.addresses)).toEqual([[]]);
  });

  it('closes on Esc on the screen, but not on Esc that clears the search text', async () => {
    create(of({ items: [ANA], archivedCount: 0 }));
    await settle();
    const panel = root().querySelector<HTMLElement>('[role="dialog"]')!;
    const search = root().querySelector<HTMLInputElement>('#choose-customer-search')!;
    const escape = () =>
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

    await type('#choose-customer-search', 'ana');
    search.dispatchEvent(escape());
    await settle();
    expect(closed).toBe(0);
    expect(search.value).toBe('');

    panel.dispatchEvent(escape());
    expect(closed).toBe(1);
  });

  it('focuses the screen when it opens, and Add customer when the form closes', async () => {
    create(of({ items: [ANA], archivedCount: 0 }));
    await settle();
    expect(document.activeElement).toBe(root().querySelector('[role="dialog"]'));

    button('Add customer').click();
    await settle();
    button('Cancel').click();
    await settle();

    expect(formShown()).toBe(false);
    expect(document.activeElement).toBe(button('Add customer'));
  });

  it('focuses Add customer when the form it opened closes, also after a search with no match', async () => {
    create(of({ items: [ANA], archivedCount: 0 }));
    await settle();
    await type('#choose-customer-search', 'Lin');

    button('Add customer').click();
    await settle();
    button('Cancel').click();
    await settle();

    expect(formShown()).toBe(false);
    expect(document.activeElement).toBe(button('Add customer'));
  });
});
