import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CatalogItemType, NewCatalogItem, TaxStatus } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { ItemForm } from '../item-form/item-form';
import { ItemRowData } from '../item-row-data';
import { ItemPicker } from './item-picker';
import { ToastService } from '../../ui/toast/toast.service';
import { ItemPickerResult, PickerItem } from './item-picker-result';

/*
 * The Item picker "Choose items" through a stub caller (Design Notes 2.5-T1b, sections 4.1 and 4.4, and 4.2-T2 tests,
 * section 4.1; layouts `layouts/estimate-line-items/`). Everything is found by role, accessible name and visible text
 * only, never by CSS class or a child component's tag. The one exception is `app-item-picker`, to check that the
 * caller removed the picker.
 */

const AC_REPAIR: PickerItem = {
  id: 'id-ac',
  name: 'AC repair',
  unitPrice: 1234.56,
  type: 'Service',
  taxStatus: 'NotTaxable',
};

const PAINT: PickerItem = {
  id: 'id-paint',
  name: 'Paint touch-up',
  unitPrice: 85,
  type: 'Service',
  taxStatus: 'Taxable',
};

const PIPE: PickerItem = {
  id: 'id-pipe',
  name: '3/4" pipe',
  unitPrice: 12.5,
  type: 'Material',
  taxStatus: 'Taxable',
};

const FILTER: PickerItem = {
  id: 'id-filter',
  name: '#2 filter',
  unitPrice: 999_999.99,
  type: 'Material',
  taxStatus: 'NotTaxable',
};

const GUTTER: PickerItem = {
  id: 'id-gutter',
  name: 'gutter cleaning',
  unitPrice: 0,
  type: 'Service',
  taxStatus: 'NotTaxable',
};

/**
 * Deliberately not in My Items order, and no name holds another, so a row is found by its name alone. "#2 filter" and
 * "3/4" pipe" have no "a", so an unsorted or unfiltered list can't pass by chance.
 */
const ITEMS: readonly PickerItem[] = [PAINT, PIPE, AC_REPAIR, FILTER, GUTTER];

/** The names of `ITEMS` in My Items order: letters A–Z (case ignored), then symbols, then digits. */
const MY_ITEMS_ORDER = ['AC repair', 'gutter cleaning', 'Paint touch-up', '#2 filter', '3/4" pipe'];

/** What each row shows besides the name: the badge's name, the price and the tax status. */
const SHOWN: Record<string, { badge: string; price: string; tax: string }> = {
  'AC repair': { badge: 'Service', price: '$1,234.56', tax: 'Not taxable' },
  'gutter cleaning': { badge: 'Service', price: '$0.00', tax: 'Not taxable' },
  'Paint touch-up': { badge: 'Service', price: '$85.00', tax: 'Taxable' },
  '#2 filter': { badge: 'Material', price: '$999,999.99', tax: 'Not taxable' },
  '3/4" pipe': { badge: 'Material', price: '$12.50', tax: 'Taxable' },
};

/** A search text that no name matches. */
const NO_MATCH = 'zebra';

/** What the caller gets for an item: exactly name, unit price, type and tax status. */
function returned(item: PickerItem): ItemRowData {
  return {
    name: item.name,
    unitPrice: item.unitPrice,
    type: item.type,
    taxStatus: item.taxStatus,
  };
}

/** The room the Estimate form leaves when it has no Line items (20 minus none). */
const ROOM_EMPTY_FORM = 20;

/** The limit text the caller gives the picker (BUG-022): the picker shows it as it is after a refused tap. */
const LIMIT_TEXT = 'An estimate can have up to 20 items.';

/** Stands in for the Estimate editor: shows the picker, records every `done` result and removes the picker on it. */
@Component({
  selector: 'app-picker-caller',
  imports: [ItemPicker],
  template: `
    @if (showing()) {
      <app-item-picker
        [items]="items()"
        [roomLeft]="roomLeft()"
        [limitText]="limitText"
        [unavailableIds]="unavailable()"
        (done)="onDone($event)"
      />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PickerCaller {
  readonly showing = signal(false);
  readonly items = signal<readonly PickerItem[]>([]);
  readonly roomLeft = signal(ROOM_EMPTY_FORM);
  readonly unavailable = signal<readonly string[]>([]);
  readonly limitText = LIMIT_TEXT;
  readonly results: ItemPickerResult[] = [];

  open(items: readonly PickerItem[], roomLeft: number): void {
    this.items.set(items);
    this.roomLeft.set(roomLeft);
    this.showing.set(true);
  }

  onDone(result: ItemPickerResult): void {
    this.results.push(result);
    this.showing.set(false);
  }
}

describe('ItemPicker', () => {
  let fixture: ComponentFixture<PickerCaller>;

  /** The catalog service the New item form saves through (2.5-T2c); ticking never calls it. */
  let createItem: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    createItem = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        // The picker shows "Saved to My Items." through it (Design Note 4.2-T2 tests, section 4, C1).
        ToastService,
        {
          provide: CatalogItemService,
          useValue: {
            list: vi.fn(),
            create: createItem,
            update: vi.fn(),
            get: vi.fn(),
            delete: vi.fn(),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(PickerCaller);
    fixture.detectChanges();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** Every `done` result the caller got, in order. */
  function results(): ItemPickerResult[] {
    return fixture.componentInstance.results;
  }

  /** The caller still shows the picker. */
  function pickerShown(): boolean {
    return root().querySelector('app-item-picker') !== null;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** The caller opens the picker with `items` and the room its form leaves. */
  async function open(items: readonly PickerItem[], roomLeft = ROOM_EMPTY_FORM): Promise<void> {
    fixture.componentInstance.open(items, roomLeft);
    await settle();
  }

  /** Visible text with runs of whitespace as one space. */
  function text(element: Element): string {
    return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** A button's accessible name: its `aria-label`, else its text. */
  function nameOf(button: Element): string {
    return button.getAttribute('aria-label') ?? text(button);
  }

  /** The text of the elements an `aria-labelledby` points to. */
  function labelledBy(element: Element): string {
    const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
    const all = [...root().querySelectorAll('[id]')];
    return ids
      .map((id) => all.find((labeller) => labeller.id === id))
      .map((labeller) => (labeller ? text(labeller) : ''))
      .join(' ')
      .trim();
  }

  /** The dialog named "Choose items". */
  function dialog(): HTMLElement {
    const found = [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
      (candidate) => labelledBy(candidate) === 'Choose items',
    );
    if (!found) {
      throw new Error('No dialog named "Choose items" is shown');
    }
    return found;
  }

  /** A field's accessible name: `aria-label`, else `aria-labelledby`, else its `<label>`s. */
  function fieldName(field: HTMLInputElement): string {
    const labels = [...(field.labels ?? [])].map((label) => text(label)).join(' ');
    return field.getAttribute('aria-label') ?? (labelledBy(field) || labels);
  }

  /** The field named "Search items"; the layouts show no visible label, only the placeholder "Search". */
  function searchField(): HTMLInputElement {
    const found = [...dialog().querySelectorAll('input')].filter(
      (candidate) => fieldName(candidate) === 'Search items',
    );
    if (found.length !== 1) {
      throw new Error(`Expected one field named "Search items", found ${found.length}`);
    }
    return found[0];
  }

  async function search(value: string): Promise<void> {
    const field = searchField();
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  /** The item rows: one checkbox each. */
  function rows(): HTMLElement[] {
    return [...dialog().querySelectorAll<HTMLElement>('[role="checkbox"]')];
  }

  /** The names of the shown rows, in order. */
  function rowNames(): string[] {
    return rows().map(
      (candidate) =>
        MY_ITEMS_ORDER.find((name) => text(candidate).includes(name)) ??
        `unknown row "${text(candidate)}"`,
    );
  }

  /** The row of the item called `name`. */
  function row(name: string): HTMLElement {
    const found = rows().filter((candidate) => text(candidate).includes(name));
    if (found.length !== 1) {
      throw new Error(`Expected one row "${name}", found ${found.length}`);
    }
    return found[0];
  }

  function isChecked(name: string): boolean {
    return row(name).getAttribute('aria-checked') === 'true';
  }

  async function tapRow(name: string): Promise<void> {
    row(name).click();
    await settle();
  }

  /** The button of the dialog whose accessible name is `name`, or null. */
  function findButton(name: string): HTMLButtonElement | null {
    return (
      [...dialog().querySelectorAll('button')].find((candidate) => nameOf(candidate) === name) ??
      null
    );
  }

  /** The button of the dialog whose accessible name is `name`. */
  function button(name: string): HTMLButtonElement {
    const found = findButton(name);
    if (!found) {
      throw new Error(`No button "${name}" in the dialog`);
    }
    return found;
  }

  async function tapButton(name: string): Promise<void> {
    button(name).click();
    await settle();
  }

  /** Save is inactive: `disabled` or `aria-disabled="true"`, whichever the build uses. */
  function saveInactive(): boolean {
    const save = button('Save');
    return save.disabled || save.getAttribute('aria-disabled') === 'true';
  }

  /** Add new item is inactive: `aria-disabled="true"`, so it stays in the Tab order and is read as dimmed. */
  function addNewInactive(): boolean {
    return button('Add new item').getAttribute('aria-disabled') === 'true';
  }

  /** The New item form, or null. */
  function addNewForm(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => labelledBy(candidate) === 'New item',
      ) ?? null
    );
  }

  /** `first` comes before `second` in the page. */
  function isBefore(first: Node, second: Node): boolean {
    return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  }

  /** ✕ */
  async function close(): Promise<void> {
    await tapButton('Close');
  }

  describe('layout', () => {
    it('opens as the dialog "Choose items": ✕, Search, Add new item, the rows in My Items order none ticked, Cancel and Save', async () => {
      await open(ITEMS);

      expect(button('Close')).toBeTruthy();
      expect(searchField().placeholder).toBe('Item name');
      expect(searchField().labels?.[0].classList).not.toContain('visually-hidden');
      const addNew = button('Add new item');
      expect(isBefore(searchField(), addNew)).toBe(true);
      expect(isBefore(addNew, rows()[0])).toBe(true);
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      for (const name of MY_ITEMS_ORDER) {
        const shown = SHOWN[name];
        const rowText = text(row(name));
        expect(row(name).querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
          shown.badge,
        );
        expect(rowText).toContain(shown.price);
        expect(rowText).toContain(shown.tax);
        expect(rowText).not.toContain(shown.tax === 'Taxable' ? 'Not taxable' : 'Taxable');
        expect(row(name).getAttribute('aria-checked')).toBe('false');
      }
      const cancel = button('Cancel');
      const save = button('Save');
      expect(isBefore(rows()[rows().length - 1], cancel)).toBe(true);
      expect(isBefore(cancel, save)).toBe(true);
      const menus = [...root().querySelectorAll('button')].filter((candidate) =>
        nameOf(candidate).startsWith('Actions for'),
      );
      expect(menus).toEqual([]);
      const dialogText = text(dialog());
      expect(dialogText).not.toContain('No items yet.');
      expect(dialogText).not.toContain('No items found.');
      expect(dialogText).not.toContain(LIMIT_TEXT);
    });

    it('opens with the focus inside the dialog but not on Search items, so the phone keyboard stays closed', async () => {
      await open(ITEMS);

      expect(dialog().contains(document.activeElement)).toBe(true);
      expect(document.activeElement).not.toBe(searchField());
    });

    it('shows the magnifier in Search items, as the other searches do, hidden from screen readers', async () => {
      await open(ITEMS);

      const magnifier = searchField().parentElement?.querySelector('app-icon[name="search"]');
      expect(magnifier).not.toBeNull();
      expect(magnifier?.getAttribute('aria-hidden')).toBe('true');
      expect(isBefore(magnifier!, searchField())).toBe(true);
    });

    it('shows Add new item whatever the search and the ticks', async () => {
      await open(ITEMS);
      expect(findButton('Add new item')).not.toBeNull();

      await search('gutter');
      expect(rowNames()).toEqual(['gutter cleaning']);
      expect(findButton('Add new item')).not.toBeNull();

      await tapRow('gutter cleaning');
      expect(findButton('Add new item')).not.toBeNull();

      await search('a');
      expect(rowNames()).toEqual(['AC repair', 'gutter cleaning', 'Paint touch-up']);
      await tapRow('AC repair');
      expect(findButton('Add new item')).not.toBeNull();

      await search(NO_MATCH);
      expect(findButton('Add new item')).not.toBeNull();
    });
  });

  describe('ticking', () => {
    it('ticks a row on a tap and unticks it on another tap; a row ticked again goes to the end', async () => {
      await open(ITEMS);

      await tapRow('AC repair');
      expect(isChecked('AC repair')).toBe(true);
      await tapRow('Paint touch-up');

      await tapRow('AC repair');
      expect(row('AC repair').getAttribute('aria-checked')).toBe('false');

      await tapRow('AC repair');
      expect(isChecked('AC repair')).toBe(true);
      await tapButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PAINT), returned(AC_REPAIR)] },
      ]);
    });

    it('checks several rows', async () => {
      await open(ITEMS);

      await tapRow('Paint touch-up');
      await tapRow('AC repair');
      await tapRow('3/4" pipe');

      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([
        'AC repair',
        'Paint touch-up',
        '3/4" pipe',
      ]);
    });

    it('keeps the ticks across a new search, and Save after it returns them in the tap order', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapRow('Paint touch-up');

      await search('pipe');
      expect(rowNames()).toEqual(['3/4" pipe']);
      await tapRow('3/4" pipe');

      await search('');
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([
        'AC repair',
        'Paint touch-up',
        '3/4" pipe',
      ]);

      await search('pipe');
      await tapButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(AC_REPAIR), returned(PAINT), returned(PIPE)] },
      ]);
    });
  });

  describe('Save and Cancel', () => {
    it('Save is inactive with nothing ticked and returns nothing; a tick makes it active, unticking all inactive again', async () => {
      await open(ITEMS);
      expect(saveInactive()).toBe(true);

      await tapButton('Save');
      expect(results()).toStrictEqual([]);
      expect(pickerShown()).toBe(true);

      await tapRow('gutter cleaning');
      expect(saveInactive()).toBe(false);
      await tapRow('#2 filter');
      expect(saveInactive()).toBe(false);

      await tapRow('gutter cleaning');
      await tapRow('#2 filter');
      expect(saveInactive()).toBe(true);
      await tapButton('Save');
      expect(results()).toStrictEqual([]);
    });

    it('returns the ticked items in the order they were tapped on Save and goes away', async () => {
      await open(ITEMS);
      await tapRow('Paint touch-up');
      await tapRow('AC repair');
      await tapRow('3/4" pipe');

      await tapButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PAINT), returned(AC_REPAIR), returned(PIPE)] },
      ]);
      expect(pickerShown()).toBe(false);
    });

    it('lets an item that was already added be ticked and returned again', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapButton('Save');

      await open(ITEMS);
      expect(isChecked('AC repair')).toBe(false);
      await tapRow('AC repair');
      await tapButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(AC_REPAIR)] },
        { kind: 'added', items: [returned(AC_REPAIR)] },
      ]);
      expect(pickerShown()).toBe(false);
    });

    it('returns closed on Cancel with items ticked, at once, and opens again with nothing ticked', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapRow('#2 filter');

      await tapButton('Cancel');

      expect(results()).toStrictEqual([{ kind: 'closed' }]);
      expect(pickerShown()).toBe(false);
      expect(text(root())).not.toContain('Discard changes?');

      await open(ITEMS);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([]);
      expect(saveInactive()).toBe(true);
    });

    it('returns closed on ✕ and on Esc with items ticked, and opens again with nothing ticked', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapRow('#2 filter');

      await close();

      expect(results()).toStrictEqual([{ kind: 'closed' }]);
      expect(pickerShown()).toBe(false);

      await open(ITEMS);
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([]);
      expect(saveInactive()).toBe(true);

      await tapRow('gutter cleaning');
      dialog().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(results()).toStrictEqual([{ kind: 'closed' }, { kind: 'closed' }]);
      expect(pickerShown()).toBe(false);
    });
  });

  describe('limit', () => {
    it('with room for 2, makes two ticks but not the third and shows the limit text from the caller', async () => {
      await open(ITEMS, 2);
      await tapRow('Paint touch-up');
      await tapRow('AC repair');

      await tapRow('3/4" pipe');

      expect(isChecked('3/4" pipe')).toBe(false);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual(['AC repair', 'Paint touch-up']);
      expect(text(dialog())).toContain(LIMIT_TEXT);

      await tapButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PAINT), returned(AC_REPAIR)] },
      ]);
    });

    it('counts the ticks across a search, and makes the next tick again after an untick', async () => {
      await open(ITEMS, 2);
      await tapRow('gutter cleaning');
      await search('pipe');
      await tapRow('3/4" pipe');

      await search('filter');
      await tapRow('#2 filter');
      expect(isChecked('#2 filter')).toBe(false);
      expect(text(dialog())).toContain(LIMIT_TEXT);

      await search('');
      await tapRow('gutter cleaning');
      await tapRow('#2 filter');
      expect(isChecked('#2 filter')).toBe(true);
      await tapButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PIPE), returned(FILTER)] },
      ]);
    });

    it('hides the limit text after an untick', async () => {
      await open(ITEMS, 2);
      await tapRow('Paint touch-up');
      await tapRow('AC repair');
      await tapRow('3/4" pipe');
      expect(text(dialog())).toContain(LIMIT_TEXT);

      await tapRow('AC repair');

      expect(text(dialog())).not.toContain(LIMIT_TEXT);
    });

    it('says the limit in a status region that is there before it, and says it again on each refused tick', async () => {
      await open(ITEMS, 2);
      const regions = () => [...dialog().querySelectorAll('.limit-region[role="status"]')];
      expect(regions().length).toBe(1);
      const region = regions()[0];
      expect(text(region)).toBe('');

      await tapRow('Paint touch-up');
      await tapRow('AC repair');
      await tapRow('3/4" pipe');
      expect(regions()).toEqual([region]);
      expect(text(region)).toBe(LIMIT_TEXT);
      const first = region.firstElementChild;

      await tapRow('#2 filter');

      expect(text(region)).toBe(LIMIT_TEXT);
      expect(region.firstElementChild).not.toBeNull();
      expect(region.firstElementChild).not.toBe(first);
    });

    it('ticks every row and shows no limit when the room is more than the items', async () => {
      await open(ITEMS, ITEMS.length + 1);

      for (const name of MY_ITEMS_ORDER) {
        await tapRow(name);
      }

      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual(MY_ITEMS_ORDER);
      expect(text(dialog())).not.toContain(LIMIT_TEXT);
      expect(saveInactive()).toBe(false);
      expect(addNewInactive()).toBe(false);
    });

    it('at the limit makes Add new item inactive but still a named button, and active again after an untick', async () => {
      await open(ITEMS, 2);
      expect(addNewInactive()).toBe(false);
      await tapRow('Paint touch-up');
      expect(addNewInactive()).toBe(false);

      await tapRow('AC repair');

      expect(addNewInactive()).toBe(true);
      expect(button('Add new item').disabled).toBe(false);

      await tapRow('AC repair');

      expect(addNewInactive()).toBe(false);
    });

    it('at the limit a tap on Add new item opens nothing and shows the limit text from the caller, again on each tap', async () => {
      await open(ITEMS, 2);
      await tapRow('Paint touch-up');
      await tapRow('AC repair');
      const region = dialog().querySelector('.limit-region[role="status"]');
      expect(text(region!)).toBe('');

      await tapButton('Add new item');

      expect(addNewForm()).toBeNull();
      expect(text(region!)).toBe(LIMIT_TEXT);
      const first = region!.firstElementChild;

      await tapButton('Add new item');

      expect(addNewForm()).toBeNull();
      expect(text(region!)).toBe(LIMIT_TEXT);
      expect(region!.firstElementChild).not.toBe(first);
      expect(results()).toStrictEqual([]);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual(['AC repair', 'Paint touch-up']);

      await tapRow('AC repair');

      expect(text(region!)).toBe('');
      expect(addNewInactive()).toBe(false);
    });

    it.each([0, -1, -5])(
      'with room %i ticks no row, makes Add new item inactive and opens nothing on its tap',
      async (room) => {
        await open(ITEMS, room);

        expect(addNewInactive()).toBe(true);
        await tapRow('AC repair');
        expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([]);
        expect(text(dialog())).toContain(LIMIT_TEXT);

        await tapButton('Add new item');

        expect(addNewForm()).toBeNull();
        expect(saveInactive()).toBe(true);
        await tapButton('Save');
        expect(results()).toStrictEqual([]);
      },
    );
  });

  describe('search and empty texts', () => {
    it('counts the items: "5 items", then "1 item found", then "0 items found"', async () => {
      await open(ITEMS);
      const counter = () => dialog().querySelector('.counter');
      expect(counter()?.textContent?.trim()).toBe('5 items');
      expect(counter()?.getAttribute('role')).toBe('status');

      await search('AC');
      expect(counter()?.textContent?.trim()).toBe('1 item found');

      await search(NO_MATCH);
      expect(counter()?.textContent?.trim()).toBe('0 items found');
    });

    it('has no counter for an empty list', async () => {
      await open([]);

      expect(dialog().querySelector('.counter')).toBeNull();
    });

    it('shows "No items found for the search" and no rows when the search matches nothing, with Add new item and Save inactive', async () => {
      await open(ITEMS);

      await search(NO_MATCH);

      expect(dialog().querySelector('app-no-match h3')?.textContent?.trim()).toBe(
        "No items found for '" + NO_MATCH + "'.",
      );
      expect(text(dialog())).not.toContain('No items yet.');
      expect(rows()).toEqual([]);
      expect(findButton('Add new item')).not.toBeNull();
      expect(saveInactive()).toBe(true);
    });

    it('shows "No items yet." and "Add your first item." with Add new item, and no search field or counter, for an empty list', async () => {
      await open([]);

      const dialogText = text(dialog());
      expect(dialogText).toContain('No items yet.');
      expect(dialogText).toContain('Add your first item.');
      expect(dialog().querySelector('#item-picker-search')).toBeNull();
      expect(dialog().querySelector('.counter')).toBeNull();
      expect(dialogText).not.toContain('No items found.');
      expect(rows()).toEqual([]);
      expect(saveInactive()).toBe(true);

      await tapButton('Add new item');

      // The New item form replaces the dialog (checked in item-picker-add-item.spec.ts); the picker stays.
      expect(results()).toStrictEqual([]);
      expect(pickerShown()).toBe(true);
      expect(createItem).not.toHaveBeenCalled();
    });

    it('shows the new list when opened again without an item that was deleted', async () => {
      await open(ITEMS);
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      await close();

      await open(ITEMS.filter((item) => item !== PAINT));

      expect(rowNames()).toEqual(['AC repair', 'gutter cleaning', '#2 filter', '3/4" pipe']);
      expect(text(dialog())).not.toContain('Paint touch-up');
    });
  });

  describe('Add new item', () => {
    it("gives the focus back to the caller's button on close after Add new item and Cancel", async () => {
      // The caller's button that opens the picker, outside the picker as on the Estimate.
      const opener = document.createElement('button');
      opener.textContent = 'Add item';
      document.body.append(opener);
      try {
        opener.focus();
        await open(ITEMS);
        await tapButton('Add new item');
        const form = [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
          (candidate) => labelledBy(candidate) === 'New item',
        );
        const cancel = [...(form?.querySelectorAll('button') ?? [])].find(
          (candidate) => nameOf(candidate) === 'Cancel',
        );
        if (!cancel) {
          throw new Error('No New item form with Cancel is shown');
        }
        cancel.click();
        await settle();
        expect(dialog().contains(document.activeElement)).toBe(true);

        await close();

        expect(results()).toStrictEqual([{ kind: 'closed' }]);
        expect(document.activeElement).toBe(opener);
      } finally {
        opener.remove();
      }
    });

    it('adds one item when Save and a second submit come in the same tick with Save to My Items unchecked', async () => {
      await open(ITEMS);
      await tapButton('Add new item');
      const form = [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => labelledBy(candidate) === 'New item',
      );
      if (!form) {
        throw new Error('No New item form is shown');
      }
      const control = (label: string): HTMLInputElement => {
        const found = [...form.querySelectorAll('label')].find((candidate) =>
          text(candidate).startsWith(label),
        );
        if (!(found?.control instanceof HTMLInputElement)) {
          throw new Error(`No field labelled "${label}" in the form`);
        }
        return found.control;
      };
      for (const [label, value] of [
        ['Item name', 'Gutter cleaning'],
        ['Unit price', '120'],
      ]) {
        const input = control(label);
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      await settle();
      control('Service').click();
      control('Taxable').click();
      const saveToMyItems = [...form.querySelectorAll('input[type="checkbox"]')].find(
        (candidate) => labelledBy(candidate) === 'Save to My Items',
      );
      if (!(saveToMyItems instanceof HTMLInputElement)) {
        throw new Error('No checkbox "Save to My Items" in the form');
      }
      saveToMyItems.click();
      await settle();
      expect(saveToMyItems.checked).toBe(false);
      const save = [...form.querySelectorAll('button')].find(
        (candidate) => nameOf(candidate) === 'Save',
      );
      const formElement = form.closest('form');
      if (!save || !formElement) {
        throw new Error('No Save button in a <form>');
      }

      save.click();
      formElement.requestSubmit();
      await settle();

      // The picker comes back with the one new item ticked (the BA's answer of 2 Dec); Save returns it.
      expect(createItem).not.toHaveBeenCalled();
      expect(results()).toStrictEqual([]);
      expect(
        rows().filter((candidate) => text(candidate).includes('Gutter cleaning')),
      ).toHaveLength(1);
      await tapButton('Save');
      expect(results()).toStrictEqual([
        {
          kind: 'added',
          items: [
            { name: 'Gutter cleaning', unitPrice: 120, type: 'Service', taxStatus: 'Taxable' },
          ],
        },
      ]);
    });

    it('shows "Saved to My Items." once and adds one item when the form reports two saves before the picker shows again', async () => {
      const showToast = vi.spyOn(TestBed.inject(ToastService), 'show');
      await open(ITEMS);
      await tapButton('Add new item');
      const form = fixture.debugElement.query(By.directive(ItemForm));
      const created = {
        id: 'id-new',
        name: 'Gutter cleaning',
        unitPrice: 120,
        type: CatalogItemType.Service,
        taxStatus: TaxStatus.Taxable,
        version: 0,
      };

      form.triggerEventHandler('saved', created);
      form.triggerEventHandler('saved', created);
      await settle();

      expect(showToast.mock.calls).toEqual([['Saved to My Items.']]);
      expect(
        rows().filter((candidate) => text(candidate).includes('Gutter cleaning')),
      ).toHaveLength(1);
      await tapButton('Save');
      expect(results()).toStrictEqual([
        {
          kind: 'added',
          items: [
            { name: 'Gutter cleaning', unitPrice: 120, type: 'Service', taxStatus: 'Taxable' },
          ],
        },
      ]);
    });

    it('adds one item even when the form reports two before the picker shows again', async () => {
      await open(ITEMS);
      await tapButton('Add new item');
      const form = fixture.debugElement.query(By.directive(ItemForm));
      const typed: NewCatalogItem = {
        name: 'Gutter cleaning',
        unitPrice: 120,
        type: CatalogItemType.Service,
        taxStatus: TaxStatus.Taxable,
      };

      // Both before the next render, so the picker is still there for the second one.
      form.triggerEventHandler('entered', typed);
      form.triggerEventHandler('entered', typed);
      await settle();

      expect(results()).toStrictEqual([]);
      expect(
        rows().filter((candidate) => text(candidate).includes('Gutter cleaning')),
      ).toHaveLength(1);
      await tapButton('Save');
      expect(results()).toStrictEqual([
        {
          kind: 'added',
          items: [
            { name: 'Gutter cleaning', unitPrice: 120, type: 'Service', taxStatus: 'Taxable' },
          ],
        },
      ]);
    });
  });

  describe('items already on the Estimate (BA decision, 2 Dec 2026)', () => {
    it('stay in the list, inactive and read as "Already added"; a tap ticks nothing and Save stays inactive', async () => {
      fixture.componentInstance.unavailable.set([PAINT.id]);
      await open(ITEMS);

      expect(rowNames()).toContain('Paint touch-up');
      const paint = row('Paint touch-up');
      expect(paint.getAttribute('aria-disabled')).toBe('true');
      expect(text(paint)).toContain('Already added');
      expect(row('AC repair').getAttribute('aria-disabled')).toBeNull();

      await tapRow('Paint touch-up');

      expect(isChecked('Paint touch-up')).toBe(false);
      expect(saveInactive()).toBe(true);
      await tapRow('AC repair');
      await tapButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [returned(AC_REPAIR)] }]);
    });
  });
});
