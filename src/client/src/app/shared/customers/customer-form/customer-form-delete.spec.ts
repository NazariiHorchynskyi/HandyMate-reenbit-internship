import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import {
  CustomerResponse,
  CustomersClient,
  SwaggerException,
  UpdateCustomerRequest,
} from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerForm } from './customer-form';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

const HAS_A_JOB = "This customer has a job now and can't be deleted. You can archive instead.";
const IS_ARCHIVED = "This customer is archived now and can't be deleted.";
const DELETE_NETWORK_ERROR = "Couldn't delete. Check your signal and try again.";

function saved(overrides: Partial<CustomerResponse> = {}): CustomerResponse {
  return {
    id: ID,
    name: 'Linda Carter',
    email: 'linda@example.com',
    phones: ['5552345678'],
    addresses: [],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    version: 4,
    // The API sends null for an active Customer, although the generated type says `undefined`.
    archivedAt: null as unknown as undefined,
    canBeDeleted: true,
    ...overrides,
  };
}

function problem(status: number, code: string) {
  return { type: 't', title: 'x', status, code };
}

const NETWORK = () => throwError(() => new SwaggerException('Network', 0, '', {}, null));
const REFUSED = () => throwError(() => problem(409, 'customer.cannot_be_deleted'));
const DUPLICATE = () =>
  throwError(() => ({
    ...problem(409, 'customer.duplicate_phone'),
    duplicate: { id: 'other-id', name: 'Ana Ruiz' },
  }));
const GONE = () => throwError(() => problem(404, 'resource.not_found'));

/** **Delete customer** in the Edit customer sheet (Story 2.3, Design Note 2.3-T6). */
describe('CustomerForm: Delete customer', () => {
  let fixture: ComponentFixture<CustomerForm>;
  let updateCustomer: Mock<
    (id: string, body: UpdateCustomerRequest) => Observable<CustomerResponse>
  >;
  let getCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let archiveCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let deleteCustomer: Mock<(id: string) => Observable<void>>;
  let deletedEvents: number;
  let goneEvents: number;
  let closedEvents: number;
  let rereadEvents: CustomerResponse[];

  beforeEach(() => {
    updateCustomer = vi.fn();
    getCustomer = vi.fn();
    archiveCustomer = vi.fn();
    deleteCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: CustomersClient,
          useValue: { updateCustomer, getCustomer, archiveCustomer, deleteCustomer },
        },
        ToastService,
      ],
    });
    deletedEvents = 0;
    goneEvents = 0;
    closedEvents = 0;
    rereadEvents = [];
  });

  afterEach(() => vi.restoreAllMocks());

  function create(customer?: CustomerResponse): void {
    fixture = TestBed.createComponent(CustomerForm);
    if (customer) {
      fixture.componentRef.setInput('customer', customer);
    }
    fixture.componentInstance.deleted.subscribe(() => deletedEvents++);
    fixture.componentInstance.gone.subscribe(() => goneEvents++);
    fixture.componentInstance.closed.subscribe(() => closedEvents++);
    fixture.componentInstance.reread.subscribe((value) => rereadEvents.push(value));
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function name(): HTMLInputElement {
    return query<HTMLInputElement>('#customer-name')!;
  }

  function deleteButton(): HTMLButtonElement | null {
    return query<HTMLButtonElement>('.delete-button');
  }

  function archiveButton(): HTMLButtonElement | null {
    return query<HTMLButtonElement>('.archive-button');
  }

  function banner(): HTMLElement | null {
    return query('.column > app-banner');
  }

  function dialog(): HTMLElement | null {
    return query('[role="alertdialog"]');
  }

  function buttonIn(parent: Element | null, text: string): HTMLButtonElement {
    const found = [...(parent?.querySelectorAll('button') ?? [])].find(
      (each) => each.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`There is no "${text}" button.`);
    }
    return found;
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function click(target: HTMLElement | null): Promise<void> {
    expect(target).not.toBeNull();
    target!.click();
    await settle();
  }

  async function type(field: HTMLInputElement, value: string): Promise<void> {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  async function pressEscape(target: Element): Promise<void> {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await settle();
  }

  /** **Delete customer**, then **Delete customer** in the dialog. */
  async function confirmDelete(): Promise<void> {
    await click(deleteButton());
    await click(buttonIn(dialog(), 'Delete customer'));
  }

  function expectTypedTextKept(): void {
    expect(query('app-sheet')).not.toBeNull();
    expect(name().value).toBe('Typed Name');
    expect(name().readOnly).toBe(false);
  }

  /** The amber banner of a Customer who got a Job meanwhile: no button, the focus on it, and no Delete any more. */
  function expectRefused(): void {
    expect(dialog()).toBeNull();
    expect(banner()!.classList).toContain('banner-warning');
    expect(banner()!.querySelector('.text')!.textContent?.trim()).toBe(HAS_A_JOB);
    expect(banner()!.querySelector('button, a')).toBeNull();
    expect(document.activeElement).toBe(banner());
    expect(deleteButton()).toBeNull();
    expect(archiveButton()).not.toBeNull();
  }

  it('is not in the New customer sheet', () => {
    create();

    expect(deleteButton()).toBeNull();
  });

  it('is not there when the Customer cannot be deleted, with no reason; Archive customer still asks', async () => {
    create(saved({ canBeDeleted: false }));

    expect(deleteButton()).toBeNull();
    expect(query('app-customer-actions')!.textContent?.trim()).toBe('Archive customer');

    await click(archiveButton());
    expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe('Archive Linda Carter?');
  });

  it('is above Archive customer at the end of the Edit sheet body, under the notes', () => {
    create(saved());

    expect(deleteButton()?.textContent?.trim()).toBe('Delete customer');
    expect(deleteButton()!.closest('.body')).not.toBeNull();
    expect(deleteButton()!.closest('.footer')).toBeNull();
    expect(query('#customer-notes')!.compareDocumentPosition(deleteButton()!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(deleteButton()!.compareDocumentPosition(archiveButton()!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(dialog()).toBeNull();
  });

  it('asks first, naming the saved Customer and nothing else, with Keep it on top and focused; Keep it, Esc and the scrim keep what was typed and give the focus back', async () => {
    create(saved());
    await type(name(), 'Typed Name');

    await click(deleteButton());

    expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe('Delete Linda Carter?');
    expect([...dialog()!.querySelectorAll('p')].map((each) => each.textContent?.trim())).toEqual([
      "This can't be undone.",
    ]);
    expect(
      [...dialog()!.querySelectorAll('button')].map((each) => each.textContent?.trim()),
    ).toEqual(['Keep it', 'Delete customer']);
    expect(buttonIn(dialog(), 'Delete customer').classList).toContain('danger');
    expect(document.activeElement).toBe(buttonIn(dialog(), 'Keep it'));
    expect(dialog()!.closest('app-sheet')).not.toBeNull();

    await click(buttonIn(dialog(), 'Keep it'));
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(deleteButton());
    expectTypedTextKept();

    // Esc closes the dialog only: the sheet does not ask "Discard changes?" and stays open.
    await click(deleteButton());
    await pressEscape(buttonIn(dialog(), 'Keep it'));
    expect(dialog()).toBeNull();
    expect(discardDialog(root())).toBeNull();
    expect(document.activeElement).toBe(deleteButton());
    expectTypedTextKept();

    await click(deleteButton());
    await click(query<HTMLElement>('app-confirm-dialog .scrim'));
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(deleteButton());
    expectTypedTextKept();
    expect(closedEvents).toBe(0);
    expect(deleteCustomer).not.toHaveBeenCalled();
  });

  it('sends one delete with a spinner; nothing can be tapped or closed meanwhile; then emits deleted with no toast and stays locked', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    const answer = new Subject<void>();
    deleteCustomer.mockReturnValue(answer);

    await confirmDelete();

    const confirm = buttonIn(dialog(), 'Delete customer');
    expect(deleteCustomer).toHaveBeenCalledExactlyOnceWith(ID);
    expect(confirm.getAttribute('aria-busy')).toBe('true');
    expect(confirm.querySelector('app-spinner')).not.toBeNull();
    expect(name().readOnly).toBe(true);
    expect(buttonIn(root(), 'Save').disabled).toBe(true);
    expect(buttonIn(root(), 'Save').querySelector('app-spinner')).toBeNull();
    expect(buttonIn(root(), 'Cancel').disabled).toBe(true);
    expect(archiveButton()!.disabled).toBe(true);
    expect(archiveButton()!.querySelector('app-spinner')).toBeNull();
    expect(query('p.visually-hidden[role="status"]')?.textContent?.trim()).toBe(
      'Deleting the customer…',
    );

    await click(confirm);
    await click(buttonIn(dialog(), 'Keep it'));
    await pressEscape(confirm);
    await click(query<HTMLElement>('app-confirm-dialog .scrim'));
    expect(dialog()).not.toBeNull();
    expect(discardDialog(root())).toBeNull();
    expect(closedEvents).toBe(0);
    expect(deleteCustomer).toHaveBeenCalledTimes(1);

    answer.next();
    answer.complete();
    await settle();

    expect(deletedEvents).toBe(1);
    expect(goneEvents).toBe(0);
    expect(closedEvents).toBe(0);
    expect(TestBed.inject(ToastService).toast()).toBeNull();
    expect(name().readOnly).toBe(true);
    expect(buttonIn(root(), 'Save').disabled).toBe(true);
  });

  it('on a 404 (deleted on another device) is gone, not deleted, with no banner', async () => {
    create(saved());
    deleteCustomer.mockReturnValue(GONE());

    await confirmDelete();

    expect(goneEvents).toBe(1);
    expect(deletedEvents).toBe(0);
    expect(banner()).toBeNull();
  });

  it('on no connection or a 500 closes the dialog, keeps what was typed and shows the danger banner; Try again deletes with no question', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    deleteCustomer
      .mockReturnValueOnce(NETWORK())
      .mockReturnValueOnce(throwError(() => problem(500, 'server.unexpected')))
      .mockReturnValueOnce(of(undefined));

    await confirmDelete();

    expect(dialog()).toBeNull();
    expect(banner()!.classList).toContain('banner-danger');
    expect(banner()!.querySelector('.text')!.textContent?.trim()).toBe(DELETE_NETWORK_ERROR);
    expect(document.activeElement).toBe(banner());
    expectTypedTextKept();
    expect(deletedEvents).toBe(0);

    await click(buttonIn(banner(), 'Try again'));
    expect(deleteCustomer).toHaveBeenCalledTimes(2);
    expect(dialog()).toBeNull();
    expect(banner()!.querySelector('.text')!.textContent?.trim()).toBe(DELETE_NETWORK_ERROR);
    expectTypedTextKept();

    await click(buttonIn(banner(), 'Try again'));
    expect(deleteCustomer).toHaveBeenCalledTimes(3);
    expect(archiveCustomer).not.toHaveBeenCalled();
    expect(updateCustomer).not.toHaveBeenCalled();
    expect(deletedEvents).toBe(1);
  });

  it('Keep it after a failed delete takes its Try again away: the Customer is kept', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    deleteCustomer.mockReturnValue(NETWORK());
    await confirmDelete();
    expect(buttonIn(banner(), 'Try again')).not.toBeNull();

    await click(deleteButton());
    await click(buttonIn(dialog(), 'Keep it'));

    expect(banner()).toBeNull();
    expect(document.activeElement).toBe(deleteButton());
    expectTypedTextKept();
    expect(deleteCustomer).toHaveBeenCalledTimes(1);
  });

  it('Keep it leaves a banner about something else alone', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    updateCustomer.mockReturnValue(throwError(() => problem(409, 'resource.changed_elsewhere')));
    await click(buttonIn(root(), 'Save'));

    await click(deleteButton());
    await click(buttonIn(dialog(), 'Keep it'));

    expect(buttonIn(banner(), 'Reload')).not.toBeNull();
    expectTypedTextKept();
  });

  it('Try again after a failed delete leaves nothing to tap under Phone, where another Customer was named', async () => {
    create(saved());
    updateCustomer.mockReturnValue(DUPLICATE());
    await click(buttonIn(root(), 'Save'));
    expect(query('.group app-banner')).not.toBeNull();
    deleteCustomer.mockReturnValueOnce(NETWORK()).mockReturnValueOnce(new Subject<void>());
    await confirmDelete();

    await click(buttonIn(banner(), 'Try again'));

    expect(deleteCustomer).toHaveBeenCalledTimes(2);
    expect(query('.group app-banner')).toBeNull();
    expect(deleteButton()!.getAttribute('aria-busy')).toBe('true');
    expect(deleteButton()!.querySelector('app-spinner')).not.toBeNull();
  });

  it('so does Try again after a failed archive', async () => {
    create(saved());
    updateCustomer.mockReturnValue(DUPLICATE());
    await click(buttonIn(root(), 'Save'));
    archiveCustomer
      .mockReturnValueOnce(NETWORK())
      .mockReturnValueOnce(new Subject<CustomerResponse>());
    await click(archiveButton());
    await click(buttonIn(dialog(), 'Archive customer'));

    await click(buttonIn(banner(), 'Try again'));

    expect(archiveCustomer).toHaveBeenCalledTimes(2);
    expect(query('.group app-banner')).toBeNull();
  });

  it('a 404 that is not the answer of the API does not say the Customer is gone: what was typed stays, with Try again', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    deleteCustomer.mockReturnValue(
      throwError(() => new SwaggerException('Not found', 404, '', {}, null)),
    );

    await confirmDelete();

    expect(goneEvents).toBe(0);
    expect(buttonIn(banner(), 'Try again')).not.toBeNull();
    expectTypedTextKept();
  });

  it('on another error shows the text of the code with Try again', async () => {
    create(saved());
    deleteCustomer.mockReturnValue(throwError(() => problem(429, 'rate_limit.exceeded')));

    await confirmDelete();

    expect(dialog()).toBeNull();
    expect(banner()!.textContent).toContain(
      'Too many attempts. Please wait a few minutes and try again.',
    );
    await click(buttonIn(banner(), 'Try again'));
    expect(deleteCustomer).toHaveBeenCalledTimes(2);
  });

  describe('when a Job was added meanwhile', () => {
    it('takes Delete away at once with the amber banner, reads the Customer again and hands it over, keeping what was typed', async () => {
      create(saved());
      await type(name(), 'Typed Name');
      deleteCustomer.mockReturnValue(REFUSED());
      const read = new Subject<CustomerResponse>();
      getCustomer.mockReturnValue(read);

      await confirmDelete();

      expectRefused();
      expect(name().value).toBe('Typed Name');
      expect(getCustomer).toHaveBeenCalledExactlyOnceWith(ID);
      expect(rereadEvents).toHaveLength(0);

      const latest = saved({ name: 'Linda Renamed', version: 6, canBeDeleted: false });
      read.next(latest);
      read.complete();
      await settle();

      expectRefused();
      expectTypedTextKept();
      expect(rereadEvents).toEqual([latest]);
      expect(goneEvents).toBe(0);
      expect(deletedEvents).toBe(0);
    });

    it('found by Try again on the red banner: the amber one takes its place', async () => {
      create(saved());
      deleteCustomer.mockReturnValueOnce(NETWORK()).mockReturnValueOnce(REFUSED());
      getCustomer.mockReturnValue(of(saved({ canBeDeleted: false })));
      await confirmDelete();

      await click(buttonIn(banner(), 'Try again'));

      expectRefused();
    });

    it('a failed read changes nothing: Delete stays away, what was typed stays, and the card learns only that there is no Delete', async () => {
      create(saved());
      await type(name(), 'Typed Name');
      deleteCustomer.mockReturnValue(REFUSED());
      getCustomer.mockReturnValue(NETWORK());

      await confirmDelete();

      expectRefused();
      expectTypedTextKept();
      expect(rereadEvents).toEqual([saved({ canBeDeleted: false })]);
      expect(goneEvents).toBe(0);
    });

    it('a read that finds the Customer gone says so to the card', async () => {
      create(saved());
      deleteCustomer.mockReturnValue(REFUSED());
      getCustomer.mockReturnValue(GONE());

      await confirmDelete();

      expect(goneEvents).toBe(1);
      expect(rereadEvents).toHaveLength(0);
    });

    it('Delete comes back, and Try again in place of the amber banner, when the read says the Customer can be deleted after all', async () => {
      create(saved());
      await type(name(), 'Typed Name');
      deleteCustomer.mockReturnValue(REFUSED());
      getCustomer.mockReturnValue(of(saved({ version: 6 })));

      await confirmDelete();

      expect(getCustomer).toHaveBeenCalledTimes(1);
      expect(deleteButton()).not.toBeNull();
      expect(banner()!.querySelector('.text')!.textContent?.trim()).toBe(DELETE_NETWORK_ERROR);
      expect(buttonIn(banner(), 'Try again')).not.toBeNull();
      expect(document.activeElement).toBe(banner());
      expectTypedTextKept();
    });
  });

  it('when the Customer was archived meanwhile, the banner says so once the read answers; what was typed stays', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    deleteCustomer.mockReturnValue(REFUSED());
    const read = new Subject<CustomerResponse>();
    getCustomer.mockReturnValue(read);

    await confirmDelete();
    expectRefused();

    const latest = saved({
      version: 5,
      archivedAt: '2026-12-22T10:00:00Z',
      canBeDeleted: false,
    });
    read.next(latest);
    read.complete();
    await settle();

    expect(banner()!.classList).toContain('banner-warning');
    expect(banner()!.querySelector('.text')!.textContent?.trim()).toBe(IS_ARCHIVED);
    expect(banner()!.querySelector('button, a')).toBeNull();
    expect(document.activeElement).toBe(banner());
    expect(deleteButton()).toBeNull();
    expect(archiveButton()).not.toBeNull();
    expectTypedTextKept();
    expect(rereadEvents).toEqual([latest]);
  });

  it('follows the answer of Reload and of a save', async () => {
    create(saved());
    expect(deleteButton()).not.toBeNull();
    updateCustomer
      .mockReturnValueOnce(throwError(() => problem(409, 'resource.changed_elsewhere')))
      .mockReturnValueOnce(of(saved({ version: 7 })));
    getCustomer.mockReturnValue(of(saved({ version: 6, canBeDeleted: false })));

    await click(buttonIn(root(), 'Save'));
    await click(buttonIn(banner(), 'Reload'));
    expect(deleteButton()).toBeNull();
    expect(rereadEvents).toEqual([saved({ version: 6, canBeDeleted: false })]);

    await click(buttonIn(root(), 'Save'));
    expect(deleteButton()).not.toBeNull();
  });

  it('cannot be tapped while Save is on its way', async () => {
    create(saved());
    updateCustomer.mockReturnValue(new Subject<CustomerResponse>());
    await click(buttonIn(root(), 'Save'));

    expect(deleteButton()?.disabled).toBe(true);
    await click(deleteButton());
    expect(dialog()).toBeNull();
  });

  it('while "Discard changes?" shows, Delete customer is inert behind it', async () => {
    create(saved());
    await type(name(), 'Typed Name');
    await click(buttonIn(root(), 'Cancel'));

    expect(discardDialog(root())).not.toBeNull();
    expect(deleteButton()?.closest('[inert]')).toBeInstanceOf(HTMLElement);
  });

  it('logs nothing about the Customer, through a failure, a refusal and a delete', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    create(saved());
    deleteCustomer
      .mockReturnValueOnce(NETWORK())
      .mockReturnValueOnce(REFUSED())
      .mockReturnValueOnce(of(undefined));
    getCustomer.mockReturnValue(of(saved()));

    await confirmDelete();
    await click(buttonIn(banner(), 'Try again'));
    await confirmDelete();

    expect(deletedEvents).toBe(1);
    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
