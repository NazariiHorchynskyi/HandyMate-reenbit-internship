import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { CatalogItem, CatalogItemType, TaxStatus } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { ItemForm } from './item-form';

/** The item the Edit form opens with. */
const ITEM: CatalogItem = {
  id: 'id-ac',
  name: 'AC repair',
  unitPrice: 1234.5,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 3,
};

const SAVE_TO_MY_ITEMS = 'Save to My Items';

/** Save to My Items is the Item picker's only (Design Note 2.5-T2c, section 4.2): My Items never sets `saveChoice`. */
describe('ItemForm: Save to My Items', () => {
  let fixture: ComponentFixture<ItemForm>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CatalogItemService,
          useValue: { list: vi.fn(), create: vi.fn(), update: vi.fn(), get: vi.fn() },
        },
      ],
    });
  });

  async function create(options: { item?: CatalogItem; saveChoice?: boolean }): Promise<void> {
    fixture = TestBed.createComponent(ItemForm);
    if (options.item) {
      fixture.componentRef.setInput('item', options.item);
    }
    if (options.saveChoice !== undefined) {
      fixture.componentRef.setInput('saveChoice', options.saveChoice);
    }
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it.each([
    ['Add', undefined],
    ['Edit', ITEM],
  ])('%s without saveChoice has no checkbox', async (_form, item) => {
    await create({ item });

    expect(root().querySelector('input#item-name')).not.toBeNull();
    expect(root().querySelector('input[type="checkbox"]')).toBeNull();
    expect(root().textContent).not.toContain(SAVE_TO_MY_ITEMS);
  });

  it('with saveChoice, Enter on the checkbox does nothing', async () => {
    await create({ saveChoice: true });
    const checkbox = root().querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!checkbox) {
      throw new Error('No Save to My Items checkbox');
    }

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    checkbox.dispatchEvent(enter);

    expect(enter.defaultPrevented).toBe(true);
  });

  it('with saveChoice, the box is read-only while the item is being saved', async () => {
    const answer = new Subject<CatalogItem>();
    vi.mocked(TestBed.inject(CatalogItemService).create).mockReturnValue(answer);
    await create({ saveChoice: true });
    for (const [selector, value] of [
      ['input#item-name', 'Gutter cleaning'],
      ['input#item-price', '120'],
    ]) {
      const input = root().querySelector<HTMLInputElement>(selector);
      if (!input) {
        throw new Error(`No field ${selector}`);
      }
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    root().querySelector<HTMLInputElement>('input[name="item-type"]')?.click();
    root().querySelector<HTMLInputElement>('input[name="item-tax-status"]')?.click();
    await settle();

    root().querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await settle();
    const checkbox = root().querySelector<HTMLInputElement>('input[type="checkbox"]');

    expect(TestBed.inject(CatalogItemService).create).toHaveBeenCalledTimes(1);
    expect(checkbox?.disabled).toBe(true);
    checkbox?.click();
    await settle();
    expect(checkbox?.checked).toBe(true);

    answer.error(new Error('stop'));
  });
});
