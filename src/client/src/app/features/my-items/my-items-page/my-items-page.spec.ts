import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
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
    unitPrice: 150,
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

  /** Builds the page; each call of `CatalogItemService.list()` answers with the next of `answers` (the last one repeats). */
  function create(...answers: Observable<CatalogItem[]>[]): void {
    let call = 0;
    list = vi.fn(() => answers[Math.min(call++, answers.length - 1)]);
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

  async function openMenu(name: string): Promise<void> {
    row(name).querySelector<HTMLButtonElement>('button.actions')!.click();
    await settle();
  }

  it('loads the list once and shows "Search items" and the rows in My Items order', async () => {
    create(of(ITEMS));
    await settle();

    expect(list).toHaveBeenCalledTimes(1);
    expect(query('label[for="item-search"]')?.textContent?.trim()).toBe('Search items');
    const field = query<HTMLInputElement>('input#item-search');
    expect(field?.type).toBe('search');
    expect(field?.placeholder).toBe('Item name');
    expect(rowNames()).toEqual(MY_ITEMS_ORDER);
  });

  it('shows on each row the badge S or M named for the Type, the Item name, the Unit price and the Tax status', async () => {
    create(of(ITEMS));
    await settle();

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
        price: '$150.00',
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
    }
  });
});
