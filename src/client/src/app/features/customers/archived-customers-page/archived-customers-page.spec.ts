import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  CustomerListItemResponse,
  CustomerListResponse,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ArchivedCustomersPage } from './archived-customers-page';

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

function restored(id: string, name: string): CustomerResponse {
  return {
    id,
    name,
    email: 'x@example.com',
    phones: [],
    addresses: [],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    version: 3,
    archivedAt: undefined,
    canBeDeleted: true,
  };
}

const NETWORK = () => throwError(() => new SwaggerException('x', 0, '', {}, null));

describe('ArchivedCustomersPage', () => {
  let fixture: ComponentFixture<ArchivedCustomersPage>;
  let listCustomers: ReturnType<typeof vi.fn>;
  let restoreCustomer: ReturnType<typeof vi.fn<(id: string) => Observable<CustomerResponse>>>;

  /** Builds the page; each call of `GET /api/customers?archived=true` answers with the next of `answers`. */
  function create(...answers: Observable<CustomerListResponse>[]): void {
    let call = 0;
    listCustomers = vi.fn(() => answers[Math.min(call++, answers.length - 1)]);
    restoreCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CustomersClient, useValue: { listCustomers, restoreCustomer } },
        ToastService,
      ],
    });
    fixture = TestBed.createComponent(ArchivedCustomersPage);
    fixture.detectChanges();
  }

  afterEach(() => vi.useRealTimers());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function rowNames(): string[] {
    return [...root().querySelectorAll('.row .name')].map((n) => n.textContent!.trim());
  }

  function counter(): string | undefined {
    return query('.counter')?.textContent?.trim();
  }

  function restoreButton(name: string): HTMLButtonElement {
    return query<HTMLButtonElement>(`button[aria-label="Restore ${name}"]`)!;
  }

  function banner(): HTMLElement | null {
    return query('.page > app-banner');
  }

  function toast(): string | undefined {
    return TestBed.inject(ToastService).toast()?.message;
  }

  async function search(value: string): Promise<void> {
    const field = query<HTMLInputElement>('#archived-search')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  async function tap(button: HTMLElement | null | undefined): Promise<void> {
    button!.click();
    await settle();
  }

  it('lists the archived customers from the archived list, each row a link to its card with Restore in place of the chevron, and the note under the list', async () => {
    create(of({ items: [...ITEMS].reverse(), archivedCount: 3 }));
    await settle();

    expect(listCustomers).toHaveBeenCalledExactlyOnceWith(true);
    expect(query('label[for="archived-search"]')?.textContent?.trim()).toBe(
      'Search archived customers',
    );
    expect(query<HTMLInputElement>('#archived-search')?.placeholder).toBe('Name or phone');
    expect(counter()).toBe('3 archived customers');
    expect(rowNames()).toEqual(['Ana Ruiz', 'José Ortiz', 'Mike Lee']);

    const links = [...root().querySelectorAll<HTMLAnchorElement>('.row a.link')];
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
    const restore = restoreButton('Ana Ruiz');
    expect(restore.textContent?.trim()).toBe('Restore');
    expect(restore.closest('a')).toBeNull();
    expect(root().querySelector('.row app-icon[name="chevron-right"]')).toBeNull();

    const note = query('.note')!;
    expect(note.textContent?.trim()).toBe(
      'Archived customers stay on their past jobs, estimates and invoices. Restore a customer to add new jobs for them.',
    );
    expect(note.querySelector('app-icon')).not.toBeNull();
    expect(query('.rows')!.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('shows no email in a row, and finds nobody by an email (3.2-T2c: only Choose customer shows it)', async () => {
    create(of({ items: ITEMS, archivedCount: 3 }));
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

  it('counts one archived customer in the singular', async () => {
    create(of({ items: ITEMS.slice(0, 1), archivedCount: 1 }));
    await settle();

    expect(counter()).toBe('1 archived customer');
  });

  it('filters as the Provider types and counts the found customers; with no match says so, with no Add button', async () => {
    create(of({ items: ITEMS, archivedCount: 3 }));
    await settle();

    await search('234');
    expect(rowNames()).toEqual(['José Ortiz']);
    expect(counter()).toBe('1 archived customer found');

    await search('e');
    expect(rowNames()).toEqual(['José Ortiz', 'Mike Lee']);
    expect(counter()).toBe('2 archived customers found');

    await search(' Lin ');
    expect(rowNames()).toEqual([]);
    expect(counter()).toBe('0 archived customers found');
    expect(query('app-no-match h2')?.textContent?.trim()).toBe(
      "No archived customer called 'Lin'.",
    );
    expect(root().querySelectorAll('app-no-match button')).toHaveLength(0);
    expect(query('.note')).toBeNull();
    expect(listCustomers).toHaveBeenCalledTimes(1);
  });

  it('shows the Clear search button only with text; a tap empties the field, shows every customer and focuses the field (BUG-015)', async () => {
    create(of({ items: ITEMS, archivedCount: 3 }));
    await settle();
    const clear = () => query<HTMLButtonElement>('button[aria-label="Clear search"]');
    expect(clear()).toBeNull();

    await search('lee');
    expect(rowNames()).toEqual(['Mike Lee']);
    expect(clear()).not.toBeNull();
    expect(clear()?.type).toBe('button');

    clear()!.click();
    await settle();

    const field = query<HTMLInputElement>('#archived-search')!;
    expect(field.value).toBe('');
    expect(rowNames()).toHaveLength(3);
    expect(counter()).toBe('3 archived customers');
    expect(document.activeElement).toBe(field);
    expect(clear()).toBeNull();
    expect(listCustomers).toHaveBeenCalledTimes(1);
  });

  it('with nothing archived shows the empty state, with no search field and no counter (BUG-030)', async () => {
    create(of({ items: [], archivedCount: 0 }));
    await settle();

    expect(query('.empty-title')?.textContent?.trim()).toBe('No archived customers yet.');
    expect(query('.empty-text')?.textContent?.trim()).toBe(
      'When you archive a customer, they show up here. You can restore them anytime.',
    );
    expect(root().querySelectorAll('.empty button')).toHaveLength(0);
    expect(query('app-search-field')).toBeNull();
    expect(query('.counter')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('moves the focus to the empty state when the search field had it while the list was loading (BUG-030)', async () => {
    const answer = new Subject<CustomerListResponse>();
    create(answer);
    // No `search()` here: it waits for the page to be stable, and the list is still loading.
    const field = query<HTMLInputElement>('#archived-search')!;
    field.focus();
    field.value = 'Li';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(document.activeElement).toBe(field);

    answer.next({ items: [], archivedCount: 0 });
    answer.complete();
    await settle();

    expect(query('.empty-title')).not.toBeNull();
    expect(query('app-search-field')).toBeNull();
    expect(document.activeElement).toBe(query('app-screen-state'));
  });

  it('shows nothing for 300 ms while the list loads, then the skeleton rows', async () => {
    vi.useFakeTimers();
    create(new Subject<CustomerListResponse>());

    await vi.advanceTimersByTimeAsync(SKELETON_DELAY_MS - 1);
    fixture.detectChanges();
    expect(root().querySelectorAll('.skeleton-row')).toHaveLength(0);
    expect(counter()).toBeUndefined();

    await vi.advanceTimersByTimeAsync(1);
    fixture.detectChanges();
    expect(root().querySelectorAll('.skeleton-row').length).toBeGreaterThan(0);
    expect(query('#archived-search')).not.toBeNull();
  });

  it('on a failed load shows the error with Try again, which loads the list again', async () => {
    create(
      throwError(() => new Error('offline')),
      of({ items: ITEMS, archivedCount: 3 }),
    );
    await settle();

    expect(query('app-screen-state app-load-error')?.textContent).toContain("Couldn't load.");
    expect(query('app-screen-state app-load-error')?.textContent).toContain(
      'Check your signal and try again.',
    );
    expect(query('app-screen-state app-banner')).toBeNull();
    expect(counter()).toBeUndefined();
    expect(query('#archived-search')).not.toBeNull();

    await tap(query('app-screen-state app-load-error button'));
    expect(listCustomers).toHaveBeenCalledTimes(2);
    expect(rowNames()).toHaveLength(3);
  });

  describe('Restore', () => {
    it('shows a spinner on the tapped button and disables the others, then removes the row with no reload, counts one fewer and names the Customer in a toast', async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();
      const answer = new Subject<CustomerResponse>();
      restoreCustomer.mockReturnValue(answer);

      await tap(restoreButton('José Ortiz'));

      expect(restoreCustomer).toHaveBeenCalledExactlyOnceWith('id-jose');
      const busy = restoreButton('José Ortiz');
      expect(busy.querySelector('app-spinner')).not.toBeNull();
      expect(busy.getAttribute('aria-busy')).toBe('true');
      expect(restoreButton('Ana Ruiz').disabled).toBe(true);
      expect(restoreButton('Mike Lee').disabled).toBe(true);
      await tap(busy);
      expect(restoreCustomer).toHaveBeenCalledTimes(1);

      answer.next(restored('id-jose', 'José Ortiz'));
      answer.complete();
      await settle();

      expect(rowNames()).toEqual(['Ana Ruiz', 'Mike Lee']);
      expect(counter()).toBe('2 archived customers');
      expect(toast()).toBe('José Ortiz restored.');
      expect(restoreButton('Ana Ruiz').disabled).toBe(false);
      expect(document.activeElement).toBe(restoreButton('Mike Lee'));
      expect(listCustomers).toHaveBeenCalledTimes(1);
    });

    it('shows the empty state after the last one, with no search field and no counter, and moves the focus to it (BUG-030)', async () => {
      create(of({ items: ITEMS.slice(0, 1), archivedCount: 1 }));
      await settle();
      restoreCustomer.mockReturnValue(of(restored('id-ana', 'Ana Ruiz')));

      await tap(restoreButton('Ana Ruiz'));

      expect(rowNames()).toEqual([]);
      expect(query('.empty-title')?.textContent?.trim()).toBe('No archived customers yet.');
      expect(query('app-search-field')).toBeNull();
      expect(query('.counter')).toBeNull();
      expect(document.activeElement).toBe(query('app-screen-state'));
    });

    it('moves the focus to the row above after restoring the last row', async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();
      restoreCustomer.mockReturnValue(of(restored('id-mike', 'Mike Lee')));

      await tap(restoreButton('Mike Lee'));

      expect(rowNames()).toEqual(['Ana Ruiz', 'José Ortiz']);
      expect(document.activeElement).toBe(restoreButton('José Ortiz'));
    });

    it('moves the focus to the search field after restoring the only one the search found', async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();
      await search('lee');
      restoreCustomer.mockReturnValue(of(restored('id-mike', 'Mike Lee')));

      await tap(restoreButton('Mike Lee'));

      expect(query('app-no-match')).not.toBeNull();
      expect(document.activeElement).toBe(query('#archived-search'));
    });

    it('shows the empty state, not the search with no match, when the last one is restored while searching', async () => {
      create(of({ items: ITEMS.slice(0, 1), archivedCount: 1 }));
      await settle();
      await search('Ana');
      restoreCustomer.mockReturnValue(of(restored('id-ana', 'Ana Ruiz')));

      await tap(restoreButton('Ana Ruiz'));

      expect(query('.empty-title')?.textContent?.trim()).toBe('No archived customers yet.');
      expect(query('app-no-match')).toBeNull();
      expect(query('app-search-field')).toBeNull();
      expect(query('.counter')).toBeNull();
    });

    it("keeps another row's failure banner when a different restore succeeds", async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();
      restoreCustomer
        .mockReturnValueOnce(NETWORK())
        .mockReturnValueOnce(of(restored('id-jose', 'José Ortiz')));

      await tap(restoreButton('Ana Ruiz'));
      expect(banner()).not.toBeNull();
      await tap(restoreButton('José Ortiz'));

      expect(rowNames()).toEqual(['Ana Ruiz', 'Mike Lee']);
      expect(banner()?.querySelector('.text')?.textContent?.trim()).toBe(
        "Couldn't save. Check your signal and try again.",
      );
    });

    it('on a 429 shows the text of the code with Try again, which restores the same Customer', async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();
      restoreCustomer
        .mockReturnValueOnce(
          throwError(() => ({ type: 't', title: 'x', status: 429, code: 'rate_limit.exceeded' })),
        )
        .mockReturnValueOnce(of(restored('id-ana', 'Ana Ruiz')));

      await tap(restoreButton('Ana Ruiz'));

      expect(banner()?.querySelector('.text')?.textContent?.trim()).toBe(
        'Too many attempts. Please wait a few minutes and try again.',
      );
      await tap(banner()!.querySelector('button'));

      expect(restoreCustomer).toHaveBeenNthCalledWith(2, 'id-ana');
      expect(banner()).toBeNull();
      expect(rowNames()).toEqual(['José Ortiz', 'Mike Lee']);
    });

    it('on no connection keeps the row and shows the danger banner at the top with Try again, which restores the same Customer', async () => {
      create(of({ items: ITEMS, archivedCount: 3 }));
      await settle();
      restoreCustomer
        .mockReturnValueOnce(NETWORK())
        .mockReturnValueOnce(of(restored('id-mike', 'Mike Lee')));

      await tap(restoreButton('Mike Lee'));

      const failure = banner()!;
      expect(failure.classList).toContain('banner-danger');
      expect(failure.querySelector('.text')?.textContent?.trim()).toBe(
        "Couldn't save. Check your signal and try again.",
      );
      expect(document.activeElement).toBe(failure);
      expect(failure.compareDocumentPosition(query('#archived-search')!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(rowNames()).toEqual(['Ana Ruiz', 'José Ortiz', 'Mike Lee']);
      expect(toast()).toBeUndefined();

      await tap(failure.querySelector('button'));

      expect(restoreCustomer).toHaveBeenNthCalledWith(2, 'id-mike');
      expect(banner()).toBeNull();
      expect(rowNames()).toEqual(['Ana Ruiz', 'José Ortiz']);
      expect(toast()).toBe('Mike Lee restored.');
    });

    it.each([
      ['404', 404, 'resource.not_found'],
      ['409', 409, 'resource.changed_elsewhere'],
    ])('on a %s loads the list again', async (_, status, code) => {
      create(
        of({ items: ITEMS, archivedCount: 3 }),
        of({ items: ITEMS.slice(1), archivedCount: 2 }),
      );
      await settle();
      restoreCustomer.mockReturnValue(throwError(() => ({ type: 't', title: 'x', status, code })));

      await tap(restoreButton('Ana Ruiz'));

      expect(listCustomers).toHaveBeenCalledTimes(2);
      expect(banner()).toBeNull();
      expect(rowNames()).toEqual(['José Ortiz', 'Mike Lee']);
    });

    it.each([
      ['404', 404, 'resource.not_found'],
      ['409', 409, 'resource.changed_elsewhere'],
    ])(
      'on a %s for the last one, with the list now empty, moves the focus to the empty state (BUG-030)',
      async (_, status, code) => {
        create(
          of({ items: ITEMS.slice(0, 1), archivedCount: 1 }),
          of({ items: [], archivedCount: 0 }),
        );
        await settle();
        restoreCustomer.mockReturnValue(
          throwError(() => ({ type: 't', title: 'x', status, code })),
        );
        restoreButton('Ana Ruiz').focus();

        await tap(restoreButton('Ana Ruiz'));

        expect(listCustomers).toHaveBeenCalledTimes(2);
        expect(query('.empty-title')).not.toBeNull();
        expect(document.activeElement).toBe(query('app-screen-state'));
      },
    );
  });
});
