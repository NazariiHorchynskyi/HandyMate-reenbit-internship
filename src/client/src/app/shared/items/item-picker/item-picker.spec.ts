import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CatalogItemType, NewCatalogItem, TaxStatus } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { ItemForm } from '../item-form/item-form';
import { ItemRowData } from '../item-row-data';
import { ItemPicker } from './item-picker';
import { ItemPickerResult, PickerItem } from './item-picker-result';

/*
 * The Item picker through a stub caller (Design Note 2.5-T1b, sections 4.1 and 4.4). The 2.5-T1a layouts don't exist
 * yet, so everything is found by role, accessible name and visible text only, never by CSS class or a child
 * component's tag. The one exception is `app-item-picker`, to check that the caller removed the picker.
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

/** Stands in for the Estimate editor: shows the picker, records every `done` result and removes the picker on it. */
@Component({
  selector: 'app-picker-caller',
  imports: [ItemPicker],
  template: `
    @if (showing()) {
      <app-item-picker [items]="items()" (done)="onDone($event)" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PickerCaller {
  readonly showing = signal(false);
  readonly items = signal<readonly PickerItem[]>([]);
  readonly results: ItemPickerResult[] = [];

  open(items: readonly PickerItem[]): void {
    this.items.set(items);
    this.showing.set(true);
  }

  onDone(result: ItemPickerResult): void {
    this.results.push(result);
    this.showing.set(false);
  }
}

describe('ItemPicker', () => {
  let fixture: ComponentFixture<PickerCaller>;

  /** The catalog service the Add new item form saves through (2.5-T2c); selecting never calls it. */
  let createItem: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    createItem = vi.fn();
    TestBed.configureTestingModule({
      providers: [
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

  /** The caller opens the picker with `items`. */
  async function open(items: readonly PickerItem[]): Promise<void> {
    fixture.componentInstance.open(items);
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

  /** The dialog named "Add item". */
  function dialog(): HTMLElement {
    const found = [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
      (candidate) => labelledBy(candidate) === 'Add item',
    );
    if (!found) {
      throw new Error('No dialog named "Add item" is shown');
    }
    return found;
  }

  /** The field whose `<label>` reads "Search items". */
  function searchField(): HTMLInputElement {
    const label = [...dialog().querySelectorAll('label')].find(
      (candidate) => text(candidate) === 'Search items',
    );
    const control = label?.control;
    if (!(control instanceof HTMLInputElement)) {
      throw new Error('No field labelled "Search items" in the dialog');
    }
    return control;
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

  /** The buttons of the dialog that are neither rows nor ✕. */
  function actionButtons(): HTMLButtonElement[] {
    return [...dialog().querySelectorAll('button')].filter(
      (candidate) => candidate.getAttribute('role') !== 'checkbox' && nameOf(candidate) !== 'Close',
    );
  }

  function actionNames(): string[] {
    return actionButtons().map(nameOf);
  }

  /** The button of the dialog whose accessible name is `name`. */
  function button(name: string): HTMLButtonElement {
    const found = [...dialog().querySelectorAll('button')].find(
      (candidate) => nameOf(candidate) === name,
    );
    if (!found) {
      throw new Error(`No button "${name}" in the dialog`);
    }
    return found;
  }

  async function tapButton(name: string): Promise<void> {
    button(name).click();
    await settle();
  }

  /** ✕ */
  async function close(): Promise<void> {
    await tapButton('Close');
  }

  describe('layout and selection', () => {
    it('opens as the dialog "Add item" with ✕, the search field and the rows in My Items order, none checked', async () => {
      await open(ITEMS);

      expect(button('Close')).toBeTruthy();
      expect(searchField()).toBeTruthy();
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
      const menus = [...root().querySelectorAll('button')].filter((candidate) =>
        nameOf(candidate).startsWith('Actions for'),
      );
      expect(menus).toEqual([]);
      expect(text(dialog())).not.toContain('No items yet');
      expect(text(dialog())).not.toContain('No items found.');
    });

    it('opens with the focus inside the dialog but not on Search items, so the phone keyboard stays closed', async () => {
      await open(ITEMS);

      expect(dialog().contains(document.activeElement)).toBe(true);
      expect(document.activeElement).not.toBe(searchField());
    });

    it('checks a row on a tap and unchecks it on another tap; a row selected again goes to the end', async () => {
      await open(ITEMS);

      await tapRow('AC repair');
      expect(isChecked('AC repair')).toBe(true);
      await tapRow('Paint touch-up');

      await tapRow('AC repair');
      expect(row('AC repair').getAttribute('aria-checked')).toBe('false');

      await tapRow('AC repair');
      expect(isChecked('AC repair')).toBe(true);
      await tapButton('Add 2 items');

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

    it('keeps the selection across a search', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapRow('Paint touch-up');

      await search('pipe');
      expect(rowNames()).toEqual(['3/4" pipe']);
      await tapRow('3/4" pipe');
      expect(actionNames()).toEqual(['Add 3 items']);

      await search('');
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([
        'AC repair',
        'Paint touch-up',
        '3/4" pipe',
      ]);
      expect(actionNames()).toEqual(['Add 3 items']);

      await search('pipe');
      await tapButton('Add 3 items');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(AC_REPAIR), returned(PAINT), returned(PIPE)] },
      ]);
    });
  });

  describe('button, search and empty texts', () => {
    it('shows only Add new item with nothing selected, whatever the search', async () => {
      await open(ITEMS);
      expect(actionNames()).toEqual(['Add new item']);

      await search('gutter');
      expect(rowNames()).toEqual(['gutter cleaning']);
      expect(actionNames()).toEqual(['Add new item']);

      await search('a');
      expect(rowNames()).toEqual(['AC repair', 'gutter cleaning', 'Paint touch-up']);
      expect(actionNames()).toEqual(['Add new item']);

      await search(NO_MATCH);
      expect(actionNames()).toEqual(['Add new item']);
    });

    it('shows only "Add 1 item" with one row selected and only "Add 3 items" with three', async () => {
      await open(ITEMS);

      await tapRow('gutter cleaning');
      expect(actionNames()).toEqual(['Add 1 item']);

      await tapRow('#2 filter');
      await tapRow('AC repair');
      expect(actionNames()).toEqual(['Add 3 items']);
    });

    it('shows Add new item again when every row is unselected', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapRow('Paint touch-up');
      expect(actionNames()).toEqual(['Add 2 items']);

      await tapRow('AC repair');
      await tapRow('Paint touch-up');

      expect(actionNames()).toEqual(['Add new item']);
    });

    it('shows "No items found." and no rows when the search matches nothing', async () => {
      await open(ITEMS);

      await search(NO_MATCH);

      expect(text(dialog())).toContain('No items found.');
      expect(text(dialog())).not.toContain('No items yet');
      expect(rows()).toEqual([]);
      expect(actionNames()).toEqual(['Add new item']);
    });

    it('shows "No items yet" and "Add your first item." with Add new item for an empty list', async () => {
      await open([]);

      const dialogText = text(dialog());
      expect(dialogText).toContain('No items yet');
      expect(dialogText).toContain('Add your first item.');
      expect(dialogText).not.toContain('No items found.');
      expect(rows()).toEqual([]);
      expect(actionNames()).toEqual(['Add new item']);

      await tapButton('Add new item');

      // The Add new item form replaces the dialog (2.5-T2c, checked in item-picker-add-item.spec.ts); the picker stays.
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

  describe('result', () => {
    it('returns the selected items in the order they were tapped and goes away on Add 3 items', async () => {
      await open(ITEMS);
      await tapRow('Paint touch-up');
      await tapRow('AC repair');
      await tapRow('3/4" pipe');

      await tapButton('Add 3 items');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PAINT), returned(AC_REPAIR), returned(PIPE)] },
      ]);
      expect(pickerShown()).toBe(false);
    });

    it('lets an item that was already added be selected and returned again', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapButton('Add 1 item');

      await open(ITEMS);
      expect(isChecked('AC repair')).toBe(false);
      await tapRow('AC repair');
      await tapButton('Add 1 item');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(AC_REPAIR)] },
        { kind: 'added', items: [returned(AC_REPAIR)] },
      ]);
      expect(pickerShown()).toBe(false);
    });

    it('returns closed on ✕ and on Esc with items selected, and opens again with nothing checked', async () => {
      await open(ITEMS);
      await tapRow('AC repair');
      await tapRow('#2 filter');

      await close();

      expect(results()).toStrictEqual([{ kind: 'closed' }]);
      expect(pickerShown()).toBe(false);

      await open(ITEMS);
      expect(rowNames()).toEqual(MY_ITEMS_ORDER);
      expect(MY_ITEMS_ORDER.filter(isChecked)).toEqual([]);
      expect(actionNames()).toEqual(['Add new item']);

      await tapRow('gutter cleaning');
      dialog().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(results()).toStrictEqual([{ kind: 'closed' }, { kind: 'closed' }]);
      expect(pickerShown()).toBe(false);
    });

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
          (candidate) => labelledBy(candidate) === 'Add new item',
        );
        const cancel = [...(form?.querySelectorAll('button') ?? [])].find(
          (candidate) => nameOf(candidate) === 'Cancel',
        );
        if (!cancel) {
          throw new Error('No Add new item form with Cancel is shown');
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

    it('returns one item when Save and a second submit come in the same tick with Save to My Items unchecked', async () => {
      await open(ITEMS);
      await tapButton('Add new item');
      const form = [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => labelledBy(candidate) === 'Add new item',
      );
      if (!form) {
        throw new Error('No Add new item form is shown');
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

      expect(createItem).not.toHaveBeenCalled();
      expect(results()).toStrictEqual([
        {
          kind: 'added',
          items: [
            { name: 'Gutter cleaning', unitPrice: 120, type: 'Service', taxStatus: 'Taxable' },
          ],
        },
      ]);
    });

    it('returns one result even when the form reports two before the caller removes the picker', async () => {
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
});
