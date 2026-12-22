import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, defer, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ApiProblemDetailsCode } from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import {
  CatalogItem,
  CatalogItemType,
  CreateCatalogItemRequest,
  TaxStatus,
  UpdateCatalogItemRequest,
} from '../../../shared/items/catalog-item';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { MyItemsPage } from './my-items-page';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';

const AC_REPAIR: CatalogItem = {
  id: 'id-ac',
  name: 'AC repair',
  unitPrice: 1234.56,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.NotTaxable,
  version: 0,
};

const PAINT: CatalogItem = {
  id: 'id-paint',
  name: 'Paint touch-up',
  unitPrice: 85,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 2,
};

/**
 * Deliberately not in My Items order, and "#2 filter" and "3/4" pipe" have no "a", so an unsorted or unfiltered list
 * can't pass a sort or search test by chance.
 */
const ITEMS: CatalogItem[] = [
  PAINT,
  {
    id: 'id-pipe',
    name: '3/4" pipe',
    unitPrice: 12.5,
    type: CatalogItemType.Material,
    taxStatus: TaxStatus.Taxable,
    version: 0,
  },
  AC_REPAIR,
  {
    id: 'id-filter',
    name: '#2 filter',
    unitPrice: 999_999.99,
    type: CatalogItemType.Material,
    taxStatus: TaxStatus.NotTaxable,
    version: 1,
  },
  {
    id: 'id-gutter',
    name: 'gutter cleaning',
    unitPrice: 0,
    type: CatalogItemType.Service,
    taxStatus: TaxStatus.NotTaxable,
    version: 0,
  },
];

/** The names of `ITEMS` in My Items order: letters A–Z (case ignored), then symbols, then digits. */
const MY_ITEMS_ORDER = ['AC repair', 'gutter cleaning', 'Paint touch-up', '#2 filter', '3/4" pipe'];

/** An API problem, as the generated client throws it. */
function problem(status: number, code: string) {
  return { type: 't', title: 'x', status, code };
}

describe('MyItemsPage', () => {
  let fixture: ComponentFixture<MyItemsPage>;
  let list: ReturnType<typeof vi.fn>;
  /** The form's calls (2.4-T5b); they never answer unless a test says so. */
  let createItem: Mock<(body: CreateCatalogItemRequest) => Observable<CatalogItem>>;
  let updateItem: Mock<(id: string, body: UpdateCatalogItemRequest) => Observable<CatalogItem>>;
  let getItem: Mock<(id: string) => Observable<CatalogItem>>;
  let deleteItem: Mock<(id: string) => Observable<void>>;
  /** How many times the answers of `list()` were subscribed to: each subscription is a new GET in the app. */
  let subscriptions: number;

  beforeEach(() => {
    createItem = vi.fn(() => new Subject<CatalogItem>());
    updateItem = vi.fn(() => new Subject<CatalogItem>());
    getItem = vi.fn(() => new Subject<CatalogItem>());
    deleteItem = vi.fn(() => new Subject<void>());
  });

  /**
   * Builds the page; each call of `CatalogItemService.list()` answers with the next of `answers` (the last one repeats),
   * counting every subscription.
   */
  function create(...answers: Observable<CatalogItem[]>[]): void {
    let call = 0;
    subscriptions = 0;
    const counted = answers.map((answer) =>
      defer(() => {
        subscriptions++;
        return answer;
      }),
    );
    list = vi.fn(() => counted[Math.min(call++, counted.length - 1)]);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([]),
        {
          provide: CatalogItemService,
          useValue: { list, create: createItem, update: updateItem, get: getItem },
        },
        ToastService,
      ],
    });
    fixture = TestBed.createComponent(MyItemsPage);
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
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function rows(): HTMLLIElement[] {
    return [...root().querySelectorAll<HTMLLIElement>('ul.rows > li')];
  }

  function rowNames(): string[] {
    return rows().map((row) => row.querySelector('app-item-row .name')!.textContent!.trim());
  }

  /** The row of the item called `name`. */
  function row(name: string): HTMLLIElement {
    return rows().find((r) => r.querySelector('.name')?.textContent?.trim() === name)!;
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  function addButton(): HTMLButtonElement | undefined {
    return button('Add item');
  }

  /** Types into the search field and renders once, with no timer advanced. */
  function search(value: string): void {
    const field = query<HTMLInputElement>('#item-search')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function menu(): HTMLElement | null {
    return query<HTMLElement>('app-item-menu');
  }

  /** The menu's action buttons, without the sheet's ✕ (`.close`). */
  function menuActions(): HTMLButtonElement[] {
    return [
      ...(menu()?.querySelectorAll<HTMLButtonElement>('[role="dialog"] button') ?? []),
    ].filter((b) => !b.classList.contains('close'));
  }

  function menuAction(text: string): HTMLButtonElement {
    return menuActions().find((b) => b.textContent?.trim() === text)!;
  }

  async function openMenu(name: string): Promise<void> {
    row(name).querySelector<HTMLButtonElement>('button.actions')!.click();
    await settle();
  }

  it('loads the list once and shows "Search items" and the rows in My Items order', async () => {
    create(of(ITEMS));
    await settle();

    expect(list).toHaveBeenCalledTimes(1);
    expect(subscriptions).toBe(1);
    expect(query('label[for="item-search"]')?.textContent?.trim()).toBe('Search items');
    const field = query<HTMLInputElement>('input#item-search');
    expect(field?.type).toBe('search');
    expect(field?.placeholder).toBe('Item name');
    expect(rowNames()).toEqual(MY_ITEMS_ORDER);
    expect(query('app-sticky-action-bar')?.contains(addButton() ?? null)).toBe(true);
  });

  it('shows on each row the badge S or M named for the Type, the Item name, the Unit price and the Tax status', async () => {
    create(of(ITEMS));
    await settle();

    expect(rows()).toHaveLength(ITEMS.length);
    const shown = Object.fromEntries(
      rows().map((r) => {
        const badge = r.querySelector('app-item-row .badge')!;
        return [
          r.querySelector('.name')!.textContent!.trim(),
          {
            badge: badge.textContent!.trim(),
            role: badge.getAttribute('role'),
            label: badge.getAttribute('aria-label'),
            price: r.querySelector('.price')!.textContent!.trim(),
            tax: r.querySelector('.tax')!.textContent!.trim(),
          },
        ];
      }),
    );
    expect(shown).toEqual({
      'AC repair': {
        badge: 'S',
        role: 'img',
        label: 'Service',
        price: '$1,234.56',
        tax: 'Not taxable',
      },
      'gutter cleaning': {
        badge: 'S',
        role: 'img',
        label: 'Service',
        price: '$0.00',
        tax: 'Not taxable',
      },
      'Paint touch-up': {
        badge: 'S',
        role: 'img',
        label: 'Service',
        price: '$85.00',
        tax: 'Taxable',
      },
      '#2 filter': {
        badge: 'M',
        role: 'img',
        label: 'Material',
        price: '$999,999.99',
        tax: 'Not taxable',
      },
      '3/4" pipe': { badge: 'M', role: 'img', label: 'Material', price: '$12.50', tax: 'Taxable' },
    });
  });

  it('marks the chip of a taxable item and no other', async () => {
    create(of(ITEMS));
    await settle();

    const taxable = rows()
      .filter((r) => r.querySelector('.tax')!.classList.contains('taxable'))
      .map((r) => r.querySelector('.name')!.textContent!.trim());
    expect(taxable).toEqual(['Paint touch-up', '3/4" pipe']);
  });

  it('marks the badge of a Service (S, amber) and not that of a Material (M, blue)', async () => {
    create(of(ITEMS));
    await settle();

    const service = rows()
      .filter((r) => r.querySelector('.badge')!.classList.contains('service'))
      .map((r) => r.querySelector('.name')!.textContent!.trim());
    expect(service).toEqual(['AC repair', 'gutter cleaning', 'Paint touch-up']);
  });

  it('a tap on a row opens that item for editing and no menu', async () => {
    create(of(ITEMS));
    await settle();

    row('Paint touch-up').querySelector<HTMLButtonElement>('app-item-row button.main')!.click();
    await settle();

    expect(fixture.componentInstance.editing()).toEqual(PAINT);
    expect(fixture.componentInstance.deleting()).toBeNull();
    expect(query('app-item-menu')).toBeNull();
  });

  it('a tap on ⋮ opens the item menu for that item and opens nothing for editing', async () => {
    create(of(ITEMS));
    await settle();

    await openMenu('Paint touch-up');

    expect(query('app-item-menu')).not.toBeNull();
    expect(query('app-item-menu [role="dialog"] h2')?.textContent?.trim()).toBe('Paint touch-up');
    expect(fixture.componentInstance.editing()).toBeNull();
    expect(fixture.componentInstance.deleting()).toBeNull();
  });

  it('names each ⋮ "Actions for" its Item name, after the row\'s tap target and not inside it', async () => {
    create(of(ITEMS));
    await settle();

    expect(rows()).toHaveLength(ITEMS.length);
    for (const r of rows()) {
      const name = r.querySelector('.name')!.textContent!.trim();
      const actions = r.querySelector<HTMLButtonElement>('button.actions');
      expect(actions?.getAttribute('aria-label')).toBe(`Actions for ${name}`);
      expect(actions?.closest('button.main')).toBeNull();
      const main = r.querySelector<HTMLButtonElement>('app-item-row button.main');
      expect(
        main!.compareDocumentPosition(actions!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  describe('states', () => {
    it('shows nothing for 300 ms while the list loads, then six skeleton rows, then the rows', async () => {
      vi.useFakeTimers();
      const answer = new Subject<CatalogItem[]>();
      create(answer);

      await vi.advanceTimersByTimeAsync(SKELETON_DELAY_MS - 1);
      fixture.detectChanges();
      expect(root().querySelectorAll('.skeleton-row')).toHaveLength(0);
      expect(rows()).toHaveLength(0);
      expect(query('.empty-title')).toBeNull();
      expect(query('app-banner')).toBeNull();
      expect(query('app-no-match')).toBeNull();

      await vi.advanceTimersByTimeAsync(1);
      fixture.detectChanges();
      expect(root().querySelectorAll('.skeleton-row')).toHaveLength(6);
      expect(query('app-sticky-action-bar')?.contains(addButton() ?? null)).toBe(true);

      answer.next(ITEMS);
      answer.complete();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(root().querySelectorAll('.skeleton-row')).toHaveLength(0);
      expect(rows()).toHaveLength(ITEMS.length);
    });

    it('on a failed load shows the error with Try again, which loads the list again and shows the rows', async () => {
      create(
        throwError(() => new Error('offline')),
        of(ITEMS),
      );
      await settle();

      expect(query('app-load-error')?.textContent).toContain("Couldn't load.");
      expect(query('app-load-error')?.textContent).toContain('Check your signal and try again.');
      expect(query('app-banner')).toBeNull();
      expect(rows()).toHaveLength(0);
      expect(query('.empty-title')).toBeNull();
      expect(query('app-sticky-action-bar')?.contains(addButton() ?? null)).toBe(true);

      button('Try again')!.click();
      await settle();
      expect(list).toHaveBeenCalledTimes(2);
      expect(query('app-load-error')).toBeNull();
      expect(rows()).toHaveLength(ITEMS.length);
    });

    it('with no items shows "No items yet.", "Add your first item." and Add item in the sticky action bar, and no search field', async () => {
      create(of([]));
      await settle();

      expect(query('.empty-title')?.textContent?.trim()).toBe('No items yet.');
      expect(query('.empty-text')?.textContent?.trim()).toBe('Add your first item.');
      expect(query('#item-search')).toBeNull();
      expect(rows()).toHaveLength(0);
      expect(query('.counter')).toBeNull();
      expect(addButton()).toBeDefined();
      expect(query('app-sticky-action-bar')?.contains(addButton()!)).toBe(true);
    });
  });

  describe('search', () => {
    it('filters the rows from the first character at once, with no timer advanced, in My Items order', async () => {
      create(of(ITEMS));
      await settle();
      vi.useFakeTimers();

      search('A');

      expect(rowNames()).toEqual(['AC repair', 'gutter cleaning', 'Paint touch-up']);
    });

    it('counts the items: "N items", then "1 item found", then "0 items found"', async () => {
      create(of(ITEMS));
      await settle();
      const counter = () => query('.counter')?.textContent?.trim();
      expect(counter()).toBe(`${ITEMS.length} items`);
      expect(query('.counter')?.getAttribute('role')).toBe('status');

      search('AC');
      await settle();
      expect(counter()).toBe('1 item found');

      search('roofing');
      await settle();
      expect(counter()).toBe('0 items found');
    });

    it('with no match says no items found for the search, with no rows and Add item; clearing shows every item without a new load', async () => {
      create(of(ITEMS));
      await settle();

      search('roofing');
      await settle();
      expect(rows()).toHaveLength(0);
      expect(query('app-no-match h2')?.textContent?.trim()).toBe("No items found for 'roofing'.");
      expect(query('app-sticky-action-bar')?.contains(addButton() ?? null)).toBe(true);

      search('');
      await settle();
      expect(query('app-no-match')).toBeNull();
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(list).toHaveBeenCalledTimes(1);
      expect(subscriptions).toBe(1);
    });

    it('shows the Clear search button only with text; a tap empties the field, shows every item and focuses the field (BUG-015)', async () => {
      create(of(ITEMS));
      await settle();
      const clear = () => query<HTMLButtonElement>('button[aria-label="Clear search"]');
      expect(clear()).toBeNull();

      search('roofing');
      await settle();
      expect(rows()).toHaveLength(0);
      expect(clear()).not.toBeNull();
      expect(clear()?.type).toBe('button');

      clear()!.click();
      await settle();

      const field = query<HTMLInputElement>('#item-search')!;
      expect(field.value).toBe('');
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(document.activeElement).toBe(field);
      expect(clear()).toBeNull();
      expect(subscriptions).toBe(1);
    });
  });

  describe('item menu', () => {
    it('is titled with the Item name and has exactly the actions Edit and Delete item', async () => {
      create(of(ITEMS));
      await settle();

      await openMenu('AC repair');

      expect(menu()?.querySelector('[role="dialog"] h2')?.textContent?.trim()).toBe('AC repair');
      expect(menuActions().map((b) => b.textContent?.trim())).toEqual(['Edit', 'Delete item']);
    });

    it('Edit closes the menu and opens the item for editing', async () => {
      create(of(ITEMS));
      await settle();
      await openMenu('AC repair');

      menuAction('Edit').click();
      await settle();

      expect(menu()).toBeNull();
      expect(fixture.componentInstance.editing()).toEqual(AC_REPAIR);
      expect(fixture.componentInstance.deleting()).toBeNull();
    });

    it('Delete item closes the menu and starts the delete flow for the item', async () => {
      create(of(ITEMS));
      await settle();
      await openMenu('AC repair');

      menuAction('Delete item').click();
      await settle();

      expect(menu()).toBeNull();
      expect(fixture.componentInstance.deleting()).toEqual(AC_REPAIR);
      expect(fixture.componentInstance.editing()).toBeNull();
    });

    it('a tap on the scrim closes the menu with no change and no new load', async () => {
      create(of(ITEMS));
      await settle();
      await openMenu('AC repair');
      expect(menu()).not.toBeNull();

      menu()!.querySelector<HTMLElement>('.scrim')!.click();
      await settle();

      expect(menu()).toBeNull();
      expect(fixture.componentInstance.editing()).toBeNull();
      expect(fixture.componentInstance.deleting()).toBeNull();
      expect(rows()).toHaveLength(ITEMS.length);
      expect(list).toHaveBeenCalledTimes(1);
      expect(subscriptions).toBe(1);
    });
  });

  describe('Add and Edit item form', () => {
    function form(): HTMLElement | null {
      return query<HTMLElement>('app-item-form');
    }

    /** An element of the open form, or a failed test that names what is missing. */
    function inForm<T extends Element>(selector: string): T {
      const element = form()?.querySelector<T>(selector) ?? null;
      if (element === null) {
        throw new Error(`No ${selector} in an open item form`);
      }
      return element;
    }

    function formButton(label: string): HTMLButtonElement {
      const found = [...(form()?.querySelectorAll('button') ?? [])].find(
        (b) => b.textContent?.trim() === label,
      );
      if (found === undefined) {
        throw new Error(`No ${label} button in an open item form`);
      }
      return found;
    }

    async function typeInto(field: HTMLInputElement, value: string): Promise<void> {
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await settle();
    }

    async function pick(group: string, value: string): Promise<void> {
      inForm<HTMLInputElement>(`input[type="radio"][name="${group}"][value="${value}"]`).click();
      await settle();
    }

    /** Lets a promise chain started by an answer run to its end, then renders. */
    async function flush(): Promise<void> {
      await new Promise((resolve) => setTimeout(resolve));
      await settle();
    }

    async function openRow(name: string): Promise<void> {
      row(name).querySelector<HTMLButtonElement>('app-item-row button.main')!.click();
      await settle();
    }

    it('Add item opens the empty Add form, and a row opens the Edit form with its values', async () => {
      create(of(ITEMS));
      await settle();

      addButton()!.click();
      await settle();

      expect(inForm('[role="dialog"] h2').textContent?.trim()).toBe('New item');
      expect(inForm<HTMLInputElement>('input#item-name').value).toBe('');
      expect(inForm<HTMLInputElement>('input#item-price').value).toBe('');

      formButton('Cancel').click();
      await settle();
      expect(form()).toBeNull();

      await openRow('Paint touch-up');

      expect(inForm('[role="dialog"] h2').textContent?.trim()).toBe('Edit item');
      expect(inForm<HTMLInputElement>('input#item-name').value).toBe('Paint touch-up');
      expect(inForm<HTMLInputElement>('input#item-price').value).toBe('85.00');
    });

    it('Cancel on an unchanged Edit form closes it and clears editing, with nothing sent', async () => {
      create(of(ITEMS));
      await settle();
      await openRow('Paint touch-up');

      formButton('Cancel').click();
      await settle();

      expect(form()).toBeNull();
      expect(fixture.componentInstance.editing()).toBeNull();
      expect(updateItem).not.toHaveBeenCalled();
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
    });

    it('a valid Add closes the form and shows the new item in its sorted place, with no new load and no toast', async () => {
      const created: CatalogItem = {
        id: 'id-drain',
        name: 'Drain cleaning',
        unitPrice: 150,
        type: CatalogItemType.Service,
        taxStatus: TaxStatus.Taxable,
        version: 0,
      };
      createItem.mockReturnValue(of(created));
      create(of(ITEMS));
      await settle();
      addButton()!.click();
      await settle();

      await typeInto(inForm<HTMLInputElement>('input#item-name'), ' Drain cleaning ');
      await typeInto(inForm<HTMLInputElement>('input#item-price'), '150');
      await pick('item-type', CatalogItemType.Service);
      await pick('item-tax-status', TaxStatus.Taxable);
      formButton('Save').click();
      await flush();

      expect(createItem).toHaveBeenCalledTimes(1);
      expect(form()).toBeNull();
      expect(rowNames()).toEqual([
        'AC repair',
        'Drain cleaning',
        'gutter cleaning',
        'Paint touch-up',
        '#2 filter',
        '3/4" pipe',
      ]);
      expect(row('Drain cleaning').querySelector('.price')?.textContent?.trim()).toBe('$150.00');
      expect(list).toHaveBeenCalledTimes(1);
      expect(subscriptions).toBe(1);
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it('a valid Edit closes the form and shows the new values in their new sorted place', async () => {
      const renamed: CatalogItem = {
        ...AC_REPAIR,
        name: 'Window cleaning',
        unitPrice: 95,
        version: 1,
      };
      updateItem.mockReturnValue(of(renamed));
      create(of(ITEMS));
      await settle();
      await openRow('AC repair');

      await typeInto(inForm<HTMLInputElement>('input#item-name'), 'Window cleaning');
      await typeInto(inForm<HTMLInputElement>('input#item-price'), '95');
      formButton('Save').click();
      await flush();

      expect(updateItem).toHaveBeenCalledTimes(1);
      expect(updateItem.mock.calls[0][0]).toBe('id-ac');
      expect(updateItem.mock.calls[0][1].version).toBe(0);
      expect(form()).toBeNull();
      expect(fixture.componentInstance.editing()).toBeNull();
      expect(rowNames()).toEqual([
        'gutter cleaning',
        'Paint touch-up',
        'Window cleaning',
        '#2 filter',
        '3/4" pipe',
      ]);
      expect(row('Window cleaning').querySelector('.price')?.textContent?.trim()).toBe('$95.00');
      expect(list).toHaveBeenCalledTimes(1);
      expect(TestBed.inject(ToastService).toast()).toBeNull();
    });

    it('a valid Add while the list has not answered closes the form and loads the list again', async () => {
      createItem.mockReturnValue(
        of({
          id: 'id-drain',
          name: 'Drain cleaning',
          unitPrice: 150,
          type: CatalogItemType.Service,
          taxStatus: TaxStatus.Taxable,
          version: 0,
        }),
      );
      create(new Subject<CatalogItem[]>(), of(ITEMS));
      await settle();
      addButton()!.click();
      await settle();

      await typeInto(inForm<HTMLInputElement>('input#item-name'), 'Drain cleaning');
      await typeInto(inForm<HTMLInputElement>('input#item-price'), '150');
      await pick('item-type', CatalogItemType.Service);
      await pick('item-tax-status', TaxStatus.Taxable);
      formButton('Save').click();
      await flush();

      expect(createItem).toHaveBeenCalledTimes(1);
      expect(form()).toBeNull();
      expect(subscriptions).toBe(2);
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
    });

    it('a saved item the search would hide clears the search, so the item shows', async () => {
      createItem.mockReturnValue(
        of({
          id: 'id-drain',
          name: 'Drain cleaning',
          unitPrice: 150,
          type: CatalogItemType.Service,
          taxStatus: TaxStatus.Taxable,
          version: 0,
        }),
      );
      create(of(ITEMS));
      await settle();
      search('paint');
      await settle();
      expect(rowNames()).toEqual(['Paint touch-up']);
      addButton()!.click();
      await settle();

      await typeInto(inForm<HTMLInputElement>('input#item-name'), 'Drain cleaning');
      await typeInto(inForm<HTMLInputElement>('input#item-price'), '150');
      await pick('item-type', CatalogItemType.Service);
      await pick('item-tax-status', TaxStatus.Taxable);
      formButton('Save').click();
      await flush();

      expect(form()).toBeNull();
      expect(query<HTMLInputElement>('#item-search')!.value).toBe('');
      expect(rowNames()).toContain('Drain cleaning');
      expect(rowNames()).toHaveLength(ITEMS.length + 1);
      expect(list).toHaveBeenCalledTimes(1);
    });

    it('a 404 on Edit closes the form and loads the list again', async () => {
      updateItem.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      create(of(ITEMS), of(ITEMS.filter((item) => item.id !== AC_REPAIR.id)));
      await settle();
      await openRow('AC repair');

      await typeInto(inForm<HTMLInputElement>('input#item-name'), 'AC repair, 2 ton');
      formButton('Save').click();
      await flush();

      expect(form()).toBeNull();
      expect(subscriptions).toBe(2);
      expect(rowNames()).toEqual(['gutter cleaning', 'Paint touch-up', '#2 filter', '3/4" pipe']);
    });
  });

  describe('Back with the form open', () => {
    /** Stands in for More, the screen before My Items. */
    @Component({
      selector: 'app-more-stand-in',
      template: '<p>More</p>',
      changeDetection: ChangeDetectionStrategy.OnPush,
    })
    class MoreStandIn {}

    let harness: RouterTestingHarness;
    let router: Router;

    beforeEach(async () => {
      list = vi.fn(() => of(ITEMS));
      TestBed.configureTestingModule({
        providers: [
          provideLocationMocks(),
          provideRouter([
            { path: 'more', component: MoreStandIn },
            { path: 'more/my-items', component: MyItemsPage },
          ]),
          {
            provide: CatalogItemService,
            useValue: {
              list,
              create: createItem,
              update: updateItem,
              get: getItem,
              delete: deleteItem,
            },
          },
          ToastService,
        ],
      });
      router = TestBed.inject(Router);
      // The app does this in its first navigation, which the harness skips: the router follows browser Back.
      router.setUpLocationChangeListener();
      harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/my-items');
      await backSettle();
    });

    function page(): HTMLElement {
      return harness.routeNativeElement!;
    }

    function itemForm(): HTMLElement | null {
      return page().querySelector<HTMLElement>('app-item-form');
    }

    function pageButton(label: string): HTMLButtonElement {
      const found = [...page().querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === label,
      );
      if (found === undefined) {
        throw new Error(`No ${label} button on the page`);
      }
      return found;
    }

    /** Lets the router handle a popstate (it reacts in a `setTimeout`), then renders. */
    async function backSettle(): Promise<void> {
      for (let i = 0; i < 3; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        harness.fixture.detectChanges();
      }
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
    }

    function location(): Location {
      return TestBed.inject(Location);
    }

    function myItems(): MyItemsPage {
      return harness.routeDebugElement!.componentInstance as MyItemsPage;
    }

    /** Still on My Items: in the router and in the browser history. */
    function expectOnMyItems(): void {
      expect(router.url).toBe('/more/my-items');
      expect(location().path()).toBe('/more/my-items');
    }

    /** One more Back reaches More: closing the form used exactly one step of the history. */
    async function expectNextBackReachesMore(): Promise<void> {
      location().back();
      await backSettle();
      expect(router.url).toBe('/more');
      expect(location().path()).toBe('/more');
    }

    async function openEditForm(name: string): Promise<HTMLElement> {
      const target = [...page().querySelectorAll('ul.rows > li')].find(
        (r) => r.querySelector('.name')?.textContent?.trim() === name,
      );
      target?.querySelector<HTMLButtonElement>('app-item-row button.main')?.click();
      await backSettle();
      const opened = itemForm();
      if (opened === null || opened.querySelector('input#item-name') === null) {
        throw new Error(`The ${name} row opened no item form`);
      }
      return opened;
    }

    async function openAddForm(): Promise<HTMLElement> {
      pageButton('Add item').click();
      await backSettle();
      const opened = itemForm();
      if (opened === null || opened.querySelector('input#item-name') === null) {
        throw new Error('Add item opened no item form');
      }
      return opened;
    }

    it('on a changed form asks "Discard changes?" and stays on My Items; Discard closes the form and stays', async () => {
      const opened = await openAddForm();
      const name = opened.querySelector<HTMLInputElement>('input#item-name')!;
      name.value = 'AC repair';
      name.dispatchEvent(new Event('input'));
      await backSettle();

      location().back();
      await backSettle();

      expectOnMyItems();
      expect(discardDialog(page())?.querySelector('h2')?.textContent?.trim()).toBe(
        'Discard changes?',
      );
      expect(itemForm()?.querySelector<HTMLInputElement>('input#item-name')?.value).toBe(
        'AC repair',
      );

      pageButton('Discard').click();
      await backSettle();

      expect(itemForm()).toBeNull();
      expectOnMyItems();
      expect(page().querySelectorAll('ul.rows > li')).toHaveLength(ITEMS.length);

      await expectNextBackReachesMore();
    });

    it('on an unchanged form closes the form and stays on My Items', async () => {
      await openAddForm();

      location().back();
      await backSettle();

      expect(itemForm()).toBeNull();
      expectOnMyItems();
      expect(page().querySelectorAll('ul.rows > li')).toHaveLength(ITEMS.length);

      await expectNextBackReachesMore();
    });

    it('a second Back while "Discard changes?" shows keeps the form with what was typed (as Keep editing) and stays; after Discard the next Back reaches More', async () => {
      const opened = await openAddForm();
      const name = opened.querySelector<HTMLInputElement>('input#item-name')!;
      name.value = 'AC repair';
      name.dispatchEvent(new Event('input'));
      await backSettle();
      location().back();
      await backSettle();
      expect(discardDialog(page())?.querySelector('h2')?.textContent?.trim()).toBe(
        'Discard changes?',
      );

      location().back();
      await backSettle();

      // As Esc while the question shows: Keep editing.
      expectOnMyItems();
      expect(itemForm()).not.toBeNull();
      expect(discardDialog(page())).toBeNull();
      expect(itemForm()?.querySelector<HTMLInputElement>('input#item-name')?.value).toBe(
        'AC repair',
      );

      pageButton('Cancel').click();
      await backSettle();
      pageButton('Discard').click();
      await backSettle();

      expect(itemForm()).toBeNull();
      expectOnMyItems();
      await expectNextBackReachesMore();
    });

    it('Back while the Delete item dialog shows over a changed Edit form is Keep item: the form stays as typed, with nothing inert', async () => {
      const opened = await openEditForm('Paint touch-up');
      const name = opened.querySelector<HTMLInputElement>('input#item-name')!;
      name.value = 'Paint touch-up, 2 coats';
      name.dispatchEvent(new Event('input'));
      await backSettle();
      pageButton('Delete item').click();
      await backSettle();
      expect(page().querySelector('[role="alertdialog"] h2')?.textContent?.trim()).toBe(
        'Delete Paint touch-up?',
      );

      location().back();
      await backSettle();

      expectOnMyItems();
      expect(page().querySelector('[role="alertdialog"]')).toBeNull();
      expect(page().querySelector('[inert]')).toBeNull();
      expect(itemForm()?.querySelector<HTMLInputElement>('input#item-name')?.value).toBe(
        'Paint touch-up, 2 coats',
      );

      // The form kept its history entry: the next Back asks "Discard changes?".
      location().back();
      await backSettle();
      expectOnMyItems();
      expect(discardDialog(page())).not.toBeNull();
    });

    it('Back while a save is on its way keeps the form and stays on My Items', async () => {
      const opened = await openAddForm();
      const name = opened.querySelector<HTMLInputElement>('input#item-name')!;
      name.value = 'Drain cleaning';
      name.dispatchEvent(new Event('input'));
      const price = opened.querySelector<HTMLInputElement>('input#item-price')!;
      price.value = '150';
      price.dispatchEvent(new Event('input'));
      await backSettle();
      for (const radio of ['item-type', 'item-tax-status']) {
        opened.querySelector<HTMLInputElement>(`input[type="radio"][name="${radio}"]`)!.click();
        await backSettle();
      }
      pageButton('Save').click();
      await backSettle();
      expect(createItem).toHaveBeenCalledTimes(1);

      location().back();
      await backSettle();

      expectOnMyItems();
      expect(itemForm()).not.toBeNull();
      expect(itemForm()?.querySelector<HTMLInputElement>('input#item-name')?.value).toBe(
        'Drain cleaning',
      );
      expect(itemForm()?.textContent).not.toContain('Discard changes?');
    });

    describe('the ⋮ menu and its Delete item dialog (Design Note 2.4-T7)', () => {
      async function openItemMenu(name: string): Promise<void> {
        page()
          .querySelector<HTMLButtonElement>(`button[aria-label="Actions for ${name}"]`)!
          .click();
        await backSettle();
        expect(page().querySelector('app-item-menu')).not.toBeNull();
      }

      async function openMenuDialog(name: string): Promise<void> {
        await openItemMenu(name);
        pageButton('Delete item').click();
        await backSettle();
        expect(page().querySelector('[role="alertdialog"] h2')?.textContent?.trim()).toBe(
          `Delete ${name}?`,
        );
      }

      function rowCount(): number {
        return page().querySelectorAll('ul.rows > li').length;
      }

      it('Back with the menu open closes the menu and stays on My Items; the next Back reaches More', async () => {
        await openItemMenu('Paint touch-up');

        location().back();
        await backSettle();

        expectOnMyItems();
        expect(page().querySelector('app-item-menu')).toBeNull();
        await expectNextBackReachesMore();
      });

      it('Back with the Delete item dialog from the menu is Keep item: nothing is sent, the item stays, and the next Back reaches More', async () => {
        await openMenuDialog('Paint touch-up');

        location().back();
        await backSettle();

        expectOnMyItems();
        expect(page().querySelector('[role="alertdialog"]')).toBeNull();
        expect(deleteItem).not.toHaveBeenCalled();
        expect(rowCount()).toBe(ITEMS.length);
        await expectNextBackReachesMore();
      });

      it('Back while the DELETE from the menu is on its way keeps the dialog and stays; once deleted, the next Back reaches More', async () => {
        const pending = new Subject<void>();
        deleteItem.mockReturnValue(pending);
        await openMenuDialog('Paint touch-up');
        pageButton('Delete').click();
        await backSettle();

        location().back();
        await backSettle();

        expectOnMyItems();
        expect(page().querySelector('[role="alertdialog"]')).not.toBeNull();

        pending.next();
        pending.complete();
        await backSettle();

        expect(page().querySelector('[role="alertdialog"]')).toBeNull();
        expect(rowCount()).toBe(ITEMS.length - 1);
        expectOnMyItems();
        await expectNextBackReachesMore();
      });

      it.each<[string, () => Promise<void>]>([
        [
          'the menu closed by its scrim',
          async () => {
            await openItemMenu('Paint touch-up');
            page().querySelector<HTMLElement>('app-item-menu .scrim')!.click();
          },
        ],
        [
          'Keep item in the dialog from the menu',
          async () => {
            await openMenuDialog('Paint touch-up');
            pageButton('Keep item').click();
          },
        ],
        [
          'a delete from the menu',
          async () => {
            deleteItem.mockReturnValue(of(undefined));
            await openMenuDialog('Paint touch-up');
            pageButton('Delete').click();
          },
        ],
        [
          'Edit from the menu, then Cancel on the unchanged form',
          async () => {
            await openItemMenu('Paint touch-up');
            pageButton('Edit').click();
            await backSettle();
            expect(itemForm()).not.toBeNull();
            pageButton('Cancel').click();
          },
        ],
      ])(
        'after %s, nothing is left over the list and the next Back reaches More',
        async (_, act) => {
          await act();
          await backSettle();

          expect(page().querySelector('app-item-menu')).toBeNull();
          expect(page().querySelector('[role="alertdialog"]')).toBeNull();
          expect(itemForm()).toBeNull();
          expectOnMyItems();
          await expectNextBackReachesMore();
        },
      );
    });

    it('Forward onto the entry of a closed form shows no form and stays; the next Back reaches More', async () => {
      await openAddForm();
      location().back();
      await backSettle();
      expect(itemForm()).toBeNull();

      location().forward();
      await backSettle();

      expect(itemForm()).toBeNull();
      expectOnMyItems();

      await expectNextBackReachesMore();
    });

    it('a history move to /more with a changed form open writes no form entry under /more; Forward and Back behave', async () => {
      const opened = await openAddForm();
      const name = opened.querySelector<HTMLInputElement>('input#item-name')!;
      name.value = 'AC repair';
      name.dispatchEvent(new Event('input'));
      await backSettle();

      // Back over two entries at once: the form's entry and My Items.
      location().historyGo(-2);
      await backSettle();

      expect(router.url).toBe('/more');
      expect(location().path()).toBe('/more');
      expect((location().getState() as Record<string, unknown> | null)?.['myItemsForm']).toBe(
        undefined,
      );

      location().forward();
      await backSettle();

      expectOnMyItems();
      expect(itemForm()).toBeNull();

      location().back();
      await backSettle();

      expect(router.url).toBe('/more');
      expect(location().path()).toBe('/more');
    });

    it("with the shell's history positions, Forward over a form entry left behind goes on to the screen after it", async () => {
      TestBed.runInInjectionContext(() => new AppHistoryService());
      await openAddForm();
      await harness.navigateByUrl('/more');
      // Back lands on the form's entry: the page starts there and steps back to My Items.
      location().back();
      await backSettle();
      expectOnMyItems();
      expect(itemForm()).toBeNull();

      location().forward();
      await backSettle();
      location().forward();
      await backSettle();

      expect(router.url).toBe('/more');
      expect(location().path()).toBe('/more');

      location().back();
      await backSettle();

      expectOnMyItems();
      expect(itemForm()).toBeNull();
    });

    it('steps over a form entry left in the history when the page starts on it (a reload with the form open), so the next Back reaches More', async () => {
      // Leaving My Items with the form open leaves its entry behind, as a reload does: Back lands on it with no form.
      await openAddForm();
      await harness.navigateByUrl('/more');

      location().back();
      await backSettle();

      expect(itemForm()).toBeNull();
      expectOnMyItems();
      expect(page().querySelectorAll('ul.rows > li')).toHaveLength(ITEMS.length);

      await expectNextBackReachesMore();
    });

    it('while a save is on its way does nothing and stays on My Items; after the save, the next Back reaches More', async () => {
      const answer = new Subject<CatalogItem>();
      createItem.mockReturnValue(answer);
      const opened = await openAddForm();
      const type = (selector: string, value: string) => {
        const field = opened.querySelector<HTMLInputElement>(selector)!;
        field.value = value;
        field.dispatchEvent(new Event('input'));
      };
      type('input#item-name', 'Drain cleaning');
      type('input#item-price', '150');
      opened.querySelector<HTMLInputElement>('input[name="item-type"][value="Service"]')!.click();
      opened
        .querySelector<HTMLInputElement>('input[name="item-tax-status"][value="Taxable"]')!
        .click();
      await backSettle();
      pageButton('Save').click();
      await backSettle();
      expect(createItem).toHaveBeenCalledTimes(1);

      location().back();
      await backSettle();

      expectOnMyItems();
      expect(itemForm()).not.toBeNull();
      expect(itemForm()?.textContent).not.toContain('Discard changes?');

      answer.next({
        id: 'id-drain',
        name: 'Drain cleaning',
        unitPrice: 150,
        type: CatalogItemType.Service,
        taxStatus: TaxStatus.Taxable,
        version: 0,
      });
      answer.complete();
      await backSettle();

      expect(itemForm()).toBeNull();
      expectOnMyItems();
      await expectNextBackReachesMore();
    });

    it('on an unchanged Edit form closes the form, clears editing and stays on My Items', async () => {
      await openEditForm('Paint touch-up');

      location().back();
      await backSettle();

      expect(itemForm()).toBeNull();
      expect(myItems().editing()).toBeNull();
      expectOnMyItems();

      await expectNextBackReachesMore();
    });
  });
});
