import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import {
  CustomerListItemResponse,
  CustomerListResponse,
  CustomerResponse,
  CustomersClient,
} from '../../../api/generated/api-client';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { CustomersPage, SEARCH_URL_DELAY_MS } from './customers-page';
import { onTestFinished } from 'vitest';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

const ITEMS: CustomerListItemResponse[] = [
  {
    id: 'id-ana',
    name: 'Ana Ruiz',
    email: 'ana@example.com',
    phones: ['5550101111'],
    firstAddress: undefined,
  },
  {
    id: 'id-jose',
    name: 'José Ortiz',
    email: 'jose@example.com',
    phones: ['5550104417', '5552345678'],
    firstAddress: '1 Elm St',
  },
  {
    id: 'id-mike',
    name: 'Mike Lee',
    email: 'mike@example.com',
    phones: [],
    firstAddress: '12 Oak St',
  },
];

describe('CustomersPage', () => {
  let fixture: ComponentFixture<CustomersPage>;
  let createCustomer: ReturnType<typeof vi.fn>;
  let listCustomers: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.spyOn>;

  /** Builds the page; each call of `GET /api/customers` answers with the next of `answers` (the last one repeats). */
  function create(...answers: Observable<CustomerListResponse>[]): void {
    let call = 0;
    listCustomers = vi.fn(() => answers[Math.min(call++, answers.length - 1)]);
    createCustomer = vi.fn(() =>
      of({
        id: ID,
        name: 'Ana Ruiz',
        email: 'ana@example.com',
        phones: [],
        addresses: [],
        onSiteContactName: undefined,
        onSiteContactPhone: undefined,
        privateNotes: undefined,
        version: 0,
        archivedAt: undefined,
        canBeDeleted: true,
      } satisfies CustomerResponse),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CustomersClient, useValue: { createCustomer, listCustomers } },
        ToastService,
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(CustomersPage);
    fixture.detectChanges();
  }

  afterEach(() => vi.useRealTimers());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function newButton(): HTMLButtonElement {
    return [...root().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Add customer',
    )!;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function open(): Promise<void> {
    newButton().focus();
    newButton().click();
    await settle();
  }

  function press(key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
  }

  async function type(id: string, value: string): Promise<void> {
    const field = query<HTMLInputElement>(`#${id}`)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  function rowNames(): string[] {
    return [...root().querySelectorAll('.row .name')].map((n) => n.textContent!.trim());
  }

  function counter(): string | undefined {
    return query('.counter')?.textContent?.trim();
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  async function search(value: string): Promise<void> {
    const field = query<HTMLInputElement>('#customer-search')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  it('lists the customers by name, whatever the order of the answer, each row a link to its card with the phone, else the Address', async () => {
    create(of({ items: [...ITEMS].reverse(), archivedCount: 0 }));
    await settle();

    expect(listCustomers).toHaveBeenCalledTimes(1);
    expect(query('label[for="customer-search"]')?.textContent?.trim()).toBe('Search customers');
    expect(query<HTMLInputElement>('#customer-search')?.placeholder).toBe('Name or phone');
    expect(counter()).toBe('3 customers');
    expect(query('.counter')?.getAttribute('role')).toBe('status');
    expect(rowNames()).toEqual(['Ana Ruiz', 'José Ortiz', 'Mike Lee']);

    const links = [...root().querySelectorAll<HTMLAnchorElement>('a.row')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/customers/id-ana',
      '/customers/id-jose',
      '/customers/id-mike',
    ]);
    expect(links.map((a) => a.querySelector('.meta')?.textContent?.trim())).toEqual([
      '(555) 010-1111',
      '(555) 010-4417',
      '12 Oak St',
    ]);
  });

  it('shows no email in a row, and finds nobody by an email (3.2-T2c: only Choose customer shows it)', async () => {
    create(of({ items: ITEMS, archivedCount: 0 }));
    await settle();

    const rows = root().querySelector('.rows')?.textContent ?? '';
    for (const item of ITEMS) {
      expect(rows).not.toContain(item.email);
    }
    // "example" is in every email and in no name: an email search would find them all.
    await search('ana@example');
    expect(rowNames()).toEqual([]);
    await search('example');
    expect(rowNames()).toEqual([]);
  });

  it('filters as the Provider types, shows the second phone that matched, and counts the matches', async () => {
    create(of({ items: ITEMS, archivedCount: 0 }));
    await settle();

    await search('234');
    expect(rowNames()).toEqual(['José Ortiz']);
    expect(query('.row .meta')?.textContent?.trim()).toBe('(555) 234-5678');
    expect(counter()).toBe('1 customer found');

    await search('');
    expect(rowNames()).toHaveLength(3);
    expect(counter()).toBe('3 customers');
    expect(listCustomers).toHaveBeenCalledTimes(1);
  });

  it('with no match says no one is called that, with the text trimmed', async () => {
    create(of({ items: ITEMS, archivedCount: 0 }));
    await settle();

    await search('  Greg ');

    expect(rowNames()).toEqual([]);
    expect(counter()).toBe('0 customers found');
    expect(query('app-no-match h2')?.textContent?.trim()).toBe("No one called 'Greg'.");
    expect(query('app-no-match button')).toBeNull();
  });

  it('with no match, Add customer opens the form with an empty Name, and Cancel closes it without asking', async () => {
    create(of({ items: ITEMS, archivedCount: 0 }));
    await settle();
    await search(' Greg ');

    await open();
    expect(query<HTMLInputElement>('#customer-name')!.value).toBe('');

    [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Cancel')!.click();
    await settle();
    expect(query('app-sheet')).toBeNull();

    await open();
    expect(query<HTMLInputElement>('#customer-name')!.value).toBe('');
  });

  it('shows the Clear search button only with text; a tap empties the field, shows every customer and focuses the field (BUG-015)', async () => {
    create(of({ items: ITEMS, archivedCount: 0 }));
    await settle();
    const clear = () => query<HTMLButtonElement>('button[aria-label="Clear search"]');
    expect(clear()).toBeNull();

    await search('lee');
    expect(rowNames()).toEqual(['Mike Lee']);
    expect(clear()).not.toBeNull();
    expect(clear()?.type).toBe('button');

    clear()!.click();
    await settle();

    const field = query<HTMLInputElement>('#customer-search')!;
    expect(field.value).toBe('');
    expect(rowNames()).toEqual(['Ana Ruiz', 'José Ortiz', 'Mike Lee']);
    expect(counter()).toBe('3 customers');
    expect(document.activeElement).toBe(field);
    expect(clear()).toBeNull();
    expect(listCustomers).toHaveBeenCalledTimes(1);
  });

  it('with no customers shows the empty state and Add customer', async () => {
    create(of({ items: [], archivedCount: 0 }));
    await settle();

    expect(query('#customer-search')).toBeNull();
    expect(query('.bar .counter')).toBeNull();
    expect(query('.empty-title')?.textContent?.trim()).toBe('No customers yet.');
    expect(query('.empty-text')?.textContent?.trim()).toBe('Add your first customer.');
    expect(newButton()).toBeDefined();
  });

  describe('archived customers', () => {
    function archivedLink(): HTMLAnchorElement | null {
      return query<HTMLAnchorElement>('.bar a.archived');
    }

    it('shows the link "Archived (3)" with the archive icon on the right of the counter row, to the Archived customers screen', async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();

      const link = archivedLink()!;
      expect(link.textContent?.trim()).toBe('Archived (3)');
      expect(link.getAttribute('href')).toBe('/customers/archived');
      expect(link.hasAttribute('aria-label')).toBe(false);
      expect(link.querySelector('app-icon')).not.toBeNull();
      expect(link.previousElementSibling).toBe(query('.counter'));
    });

    it('shows "Archived (0)" with nothing archived, a plain "Archived" when the list fails to load, and no link while it loads', async () => {
      create(of({ items: ITEMS, archivedCount: 0 }));
      await settle();
      expect(archivedLink()?.textContent?.trim()).toBe('Archived (0)');
      expect(archivedLink()?.getAttribute('href')).toBe('/customers/archived');

      TestBed.resetTestingModule();
      create(new Subject<CustomerListResponse>());
      expect(archivedLink()).toBeNull();

      TestBed.resetTestingModule();
      create(throwError(() => new Error('offline')));
      await settle();
      expect(archivedLink()?.textContent?.trim()).toBe('Archived');
      expect(archivedLink()?.getAttribute('href')).toBe('/customers/archived');
      expect(button('Refresh')).toBeUndefined();
    });

    it('with every customer archived says so, with no second line, "0 customers", the link and Add customer', async () => {
      create(of({ items: [], archivedCount: 2 }));
      await settle();

      expect(query('.empty-title')?.textContent?.trim()).toBe('All your customers are archived.');
      expect(query('.empty-text')).toBeNull();
      expect(query('#customer-search')).toBeNull();
      expect(query('.bar .counter')).toBeNull();
      expect(archivedLink()?.textContent?.trim()).toBe('Archived (2)');
      expect(newButton()).toBeDefined();
    });
  });

  it('shows nothing for 300 ms while the list loads, then the skeleton rows', async () => {
    vi.useFakeTimers();
    const answer = new Subject<CustomerListResponse>();
    create(answer);

    await vi.advanceTimersByTimeAsync(SKELETON_DELAY_MS - 1);
    fixture.detectChanges();
    expect(root().querySelectorAll('.skeleton-row')).toHaveLength(0);
    expect(counter()).toBeUndefined();

    await vi.advanceTimersByTimeAsync(1);
    fixture.detectChanges();
    expect(root().querySelectorAll('.skeleton-row')).toHaveLength(6);

    answer.next({ items: ITEMS, archivedCount: 0 });
    answer.complete();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(root().querySelectorAll('.skeleton-row')).toHaveLength(0);
    expect(rowNames()).toHaveLength(3);
  });

  it('on a failed load shows the error with Try again only, which loads the list again', async () => {
    create(
      throwError(() => new Error('offline')),
      throwError(() => new Error('offline')),
      of({ items: ITEMS, archivedCount: 0 }),
    );
    await settle();

    expect(query('app-load-error')?.textContent).toContain("Couldn't load.");
    expect(query('app-load-error')?.textContent).toContain('Check your signal and try again.');
    expect(query('app-banner')).toBeNull();
    expect(counter()).toBeUndefined();

    expect(button('Refresh')).toBeUndefined();

    button('Try again')!.click();
    await settle();
    expect(listCustomers).toHaveBeenCalledTimes(2);
    expect(query('app-load-error')).not.toBeNull();

    button('Try again')!.click();
    await settle();
    expect(listCustomers).toHaveBeenCalledTimes(3);
    expect(rowNames()).toHaveLength(3);
  });

  it('has Add customer in the sticky action bar; it opens the form in a sheet titled "New customer", with the focus on Name, and with nothing typed closes on Esc, ✕ and the scrim, the focus returning to Add customer', async () => {
    create(of({ items: ITEMS, archivedCount: 0 }));
    expect(query('app-sticky-action-bar')?.contains(newButton())).toBe(true);
    expect(query('app-sheet')).toBeNull();

    await open();

    expect(query('[role="dialog"]')).not.toBeNull();
    expect(query('[role="dialog"] h2')?.textContent?.trim()).toBe('New customer');
    expect(document.activeElement).toBe(query('#customer-name'));

    press('Escape');
    await settle();
    expect(query('app-sheet')).toBeNull();
    expect(document.activeElement).toBe(newButton());

    await open();
    query<HTMLButtonElement>('.close')!.click();
    await settle();
    expect(query('app-sheet')).toBeNull();

    await open();
    query<HTMLElement>('.scrim')!.click();
    await settle();
    expect(query('app-sheet')).toBeNull();
    expect(document.activeElement).toBe(newButton());
  });

  it('with something typed, the scrim does nothing and Esc asks; Discard closes, returns the focus to Add customer, and reopening is empty', async () => {
    create(of({ items: [], archivedCount: 0 }));
    await open();
    await type('customer-name', 'Ana');

    query<HTMLElement>('.scrim')!.click();
    await settle();
    expect(query('app-sheet')).not.toBeNull();
    expect(discardDialog(root())).toBeNull();

    press('Escape');
    await settle();
    expect(discardDialog(root())?.querySelector('h2')?.textContent?.trim()).toBe(
      'Discard changes?',
    );

    // As a browser does, and jsdom does not: an element under `inert` cannot take the focus.
    const focus = HTMLElement.prototype.focus;
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
      this: HTMLElement,
      options?: FocusOptions,
    ) {
      if (!this.closest('[inert]')) {
        focus.call(this, options);
      }
    });
    onTestFinished(() => focusSpy.mockRestore());
    expect(query('app-sheet')).not.toBeNull();

    [...root().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Discard')!
      .click();
    await settle();

    expect(query('app-sheet')).toBeNull();
    expect(document.activeElement).toBe(newButton());

    await open();
    expect(query<HTMLInputElement>('#customer-name')!.value).toBe('');
  });

  it('stays open and goes nowhere when a field is wrong, then goes to the saved customer and closes the sheet after Save', async () => {
    create(of({ items: [], archivedCount: 0 }));
    await open();
    query<HTMLButtonElement>('button[type="submit"]')!.click();
    await settle();

    expect(navigate).not.toHaveBeenCalled();
    expect(query('app-sheet')).not.toBeNull();

    await type('customer-name', 'Ana Ruiz');
    await type('customer-email', 'ana@example.com');
    query<HTMLButtonElement>('button[type="submit"]')!.click();
    await settle();

    expect(createCustomer).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/customers', ID]);
    expect(query('app-sheet')).toBeNull();
    expect(TestBed.inject(ToastService).toast()?.message).toBe('Saved.');
  });
});

@Component({ template: 'card' })
class CardStub {}

describe('CustomersPage search in the URL', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'customers', component: CustomersPage },
          { path: 'customers/:id', component: CardStub },
        ]),
        provideLocationMocks(),
        {
          provide: CustomersClient,
          useValue: { listCustomers: () => of({ items: ITEMS, archivedCount: 0 }) },
        },
        ToastService,
      ],
    });
    harness = await RouterTestingHarness.create();
    // Listen to the browser's Back, as the app's router does from its first navigation.
    TestBed.inject(Router).initialNavigation();
  });

  afterEach(() => vi.useRealTimers());

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function rowNames(): string[] {
    return [...root().querySelectorAll('.row .name')].map((n) => n.textContent!.trim());
  }

  function field(): HTMLInputElement {
    return root().querySelector<HTMLInputElement>('#customer-search')!;
  }

  function url(): string {
    return TestBed.inject(Location).path();
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
  }

  async function type(value: string): Promise<void> {
    field().value = value;
    field().dispatchEvent(new Event('input'));
    await wait(0);
  }

  it('filters at once and writes the trimmed text as ?q= 300 ms after the last key, replacing the entry', async () => {
    await harness.navigateByUrl('/customers');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

    await type('Jo');
    await wait(SEARCH_URL_DELAY_MS - 100);
    await type('Jos ');
    expect(rowNames()).toEqual(['José Ortiz']);

    await wait(SEARCH_URL_DELAY_MS - 1);
    expect(url()).toBe('/customers');

    await wait(1);
    expect(url()).toBe('/customers?q=Jos');
    expect(navigate).toHaveBeenCalledOnce();
    expect(navigate.mock.calls[0][1]).toMatchObject({ replaceUrl: true });
    expect(field().value).toBe('Jos ');

    await type('');
    await wait(SEARCH_URL_DELAY_MS);
    expect(url()).toBe('/customers');
  });

  it('Clear search takes ?q= out of the URL (BUG-015)', async () => {
    await harness.navigateByUrl('/customers?q=lee');
    await wait(0);
    expect(rowNames()).toEqual(['Mike Lee']);

    root().querySelector<HTMLButtonElement>('button[aria-label="Clear search"]')!.click();
    await wait(0);
    expect(field().value).toBe('');
    expect(rowNames()).toHaveLength(3);

    await wait(SEARCH_URL_DELAY_MS);
    expect(url()).toBe('/customers');
    expect(field().value).toBe('');
  });

  it('opens with the search of ?q=, and the tab bar link without q clears it', async () => {
    await harness.navigateByUrl('/customers?q=lee');
    await wait(0);
    expect(field().value).toBe('lee');
    expect(rowNames()).toEqual(['Mike Lee']);

    await harness.navigateByUrl('/customers');
    await wait(0);
    expect(field().value).toBe('');
    expect(rowNames()).toHaveLength(3);
  });

  it('a row tapped before the URL write keeps the search for Back from the card', async () => {
    await harness.navigateByUrl('/customers');
    await type('ruiz');

    root().querySelector<HTMLAnchorElement>('a.row')!.click();
    await wait(0);
    expect(url()).toBe('/customers/id-ana');

    TestBed.inject(Location).back();
    await wait(0);
    await wait(0);
    expect(url()).toBe('/customers?q=ruiz');
    expect(field().value).toBe('ruiz');
    expect(rowNames()).toEqual(['Ana Ruiz']);
  });
});
