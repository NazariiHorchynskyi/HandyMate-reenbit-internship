import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, defer, of, throwError } from 'rxjs';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { CatalogItem, CatalogItemType, TaxStatus } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { MyItemsPage } from './my-items-page';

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

describe('MyItemsPage', () => {
  let fixture: ComponentFixture<MyItemsPage>;
  let list: ReturnType<typeof vi.fn>;
  /** How many times the answers of `list()` were subscribed to: each subscription is a new GET in the app. */
  let subscriptions: number;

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
      providers: [provideRouter([]), { provide: CatalogItemService, useValue: { list } }],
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
    return button('Add new item');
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
      expect(query('.no-match')).toBeNull();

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

      expect(query('app-banner')?.textContent).toContain(
        "Couldn't load. Check your signal and try again.",
      );
      expect(rows()).toHaveLength(0);
      expect(query('.empty-title')).toBeNull();
      expect(query('app-sticky-action-bar')?.contains(addButton() ?? null)).toBe(true);

      button('Try again')!.click();
      await settle();
      expect(list).toHaveBeenCalledTimes(2);
      expect(query('app-banner')).toBeNull();
      expect(rows()).toHaveLength(ITEMS.length);
    });

    it('with no items shows "No items yet", "Add your first item." and Add new item in the sticky action bar', async () => {
      create(of([]));
      await settle();

      expect(query('.empty-title')?.textContent?.trim()).toBe('No items yet');
      expect(query('.empty-text')?.textContent?.trim()).toBe('Add your first item.');
      expect(rows()).toHaveLength(0);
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

    it('with no match says "No items found." with no rows and Add new item; clearing shows every item without a new load', async () => {
      create(of(ITEMS));
      await settle();

      search('roofing');
      await settle();
      expect(rows()).toHaveLength(0);
      expect(query('.no-match')?.textContent?.trim()).toBe('No items found.');
      expect(query('app-sticky-action-bar')?.contains(addButton() ?? null)).toBe(true);

      search('');
      await settle();
      expect(query('.no-match')).toBeNull();
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(list).toHaveBeenCalledTimes(1);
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
});
