import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { CatalogItem, CatalogItemType, CreateCatalogItemRequest, TaxStatus } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { ItemRowData } from '../item-row-data';
import { ToastOutlet } from '../../ui/toast/toast-outlet';
import { TOAST_DURATION_MS, ToastService } from '../../ui/toast/toast.service';
import { ItemPicker } from './item-picker';
import { ItemPickerResult, PickerItem } from './item-picker-result';

/*
 * Add new item from the Item picker, through a stub caller and a stubbed catalog service (Design Notes 2.5-T2b,
 * sections 4.1 and 4.2, and 4.2-T2 tests, section 4.2; layouts of 2.5-T2a and `layouts/estimate-line-items/`). As in
 * 2.5-T1b, everything is found by role, accessible name and visible text, never by CSS class or a child component's
 * tag. The exceptions are `app-item-picker`, to check that the caller removed the picker, the scrim, and the class
 * `card` of the Save to My Items card (a look only).
 */

const AC_REPAIR: PickerItem = {
  id: 'id-ac',
  name: 'AC repair',
  unitPrice: 1234.56,
  type: 'Service',
  taxStatus: 'NotTaxable',
};

const PIPE: PickerItem = {
  id: 'id-pipe',
  name: '3/4" pipe',
  unitPrice: 12.5,
  type: 'Material',
  taxStatus: 'Taxable',
};

const ITEMS: readonly PickerItem[] = [PIPE, AC_REPAIR];

/** A search text that no item matches; also the name the Provider then types. */
const NEW_NAME = 'Gutter cleaning';

/** What the Provider types into the form, as the labels on screen read. */
interface Typed {
  readonly name: string;
  readonly price: string;
  readonly type: 'Service' | 'Material';
  readonly taxStatus: 'Taxable' | 'Not taxable';
}

/** The usual new item. */
const TYPED: Typed = {
  name: '  Gutter cleaning  ',
  price: '120',
  type: 'Service',
  taxStatus: 'Taxable',
};

/** A one-time item with the other choices and cents, so a swapped or fixed mapping can't pass. */
const TYPED_ONE_TIME: Typed = {
  name: 'Haul away old water heater',
  price: '1234.5',
  type: 'Material',
  taxStatus: 'Not taxable',
};

/** What Save sends for `TYPED`: the name trimmed, the price as a number. */
const SENT: CreateCatalogItemRequest = {
  name: NEW_NAME,
  unitPrice: 120,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
};

/**
 * What the server answers for the new item. Its name and price differ from what was typed, so the tests can tell that
 * the caller gets the saved item, not the typed one.
 */
const CREATED: CatalogItem = {
  id: 'id-gutter',
  name: 'Gutter cleaning (saved)',
  unitPrice: 125,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 0,
};

/** What the caller gets for an item of the list: exactly name, unit price, type and tax status. */
function returned(item: PickerItem): ItemRowData {
  return { name: item.name, unitPrice: item.unitPrice, type: item.type, taxStatus: item.taxStatus };
}

/** What the caller gets after a save: exactly name, unit price, type and tax status of the answer. */
const RETURNED_SAVED: ItemRowData = {
  name: 'Gutter cleaning (saved)',
  unitPrice: 125,
  type: 'Service',
  taxStatus: 'Taxable',
};

/** What the caller gets for `TYPED` with nothing saved. */
const RETURNED_TYPED: ItemRowData = {
  name: NEW_NAME,
  unitPrice: 120,
  type: 'Service',
  taxStatus: 'Taxable',
};

/** What the caller gets for `TYPED_ONE_TIME` with nothing saved. */
const RETURNED_ONE_TIME: ItemRowData = {
  name: 'Haul away old water heater',
  unitPrice: 1234.5,
  type: 'Material',
  taxStatus: 'NotTaxable',
};

/** Every name a row of the picker can show in these tests; "Gutter cleaning (saved)" before the name it holds. */
const ROW_NAMES = [CREATED.name, NEW_NAME, AC_REPAIR.name, PIPE.name, RETURNED_ONE_TIME.name];

const NAME_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_required];
const PRICE_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_price_required];
const TYPE_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_type_required];
const TAX_STATUS_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_tax_status_required];

const NAME_HELPER = 'The name of your service or material.';
const PRICE_HELPER = 'The price your customer pays.';
const SAVE_TO_MY_ITEMS = 'Save to My Items';
const SAVE_TO_MY_ITEMS_HINT = 'Uncheck if you need this item only once.';
const DISCARD_QUESTION = 'Discard changes?';
const SAVED_TO_MY_ITEMS = 'Saved to My Items.';

const PICKER_HEADING = 'Choose items';
const FORM_HEADING = 'New item';
/** The picker's button that opens the form. */
const ADD_BUTTON = 'Add new item';

const NETWORK = () => throwError(() => new SwaggerException('Network', 0, '', {}, null));

/** The room the Estimate form leaves when it has no Line items (20 minus none). */
const ROOM_EMPTY_FORM = 20;

/** The limit text the caller gives the picker (BUG-022). */
const LIMIT_TEXT = 'An estimate can have up to 20 items.';

/**
 * Stands in for the Estimate editor: shows the picker with the room its form leaves (20 by default: no Line items),
 * records every `done` result and removes the picker on it. The toast outlet stands in for the shell's.
 */
@Component({
  selector: 'app-picker-caller',
  imports: [ItemPicker, ToastOutlet],
  template: `
    @if (showing()) {
      <app-item-picker
        [items]="items()"
        [roomLeft]="roomLeft()"
        [limitText]="limitText"
        (done)="onDone($event)"
      />
    }
    <app-toast-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PickerCaller {
  readonly showing = signal(false);
  readonly items = signal<readonly PickerItem[]>([]);
  readonly roomLeft = signal(ROOM_EMPTY_FORM);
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

describe('ItemPicker: Add new item', () => {
  let fixture: ComponentFixture<PickerCaller>;
  let createItem: Mock<(body: CreateCatalogItemRequest) => Observable<CatalogItem>>;
  let showToast: Mock<(message: string) => void>;

  beforeEach(() => {
    createItem = vi.fn(() => of(CREATED));
    TestBed.configureTestingModule({
      providers: [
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
    showToast = vi.spyOn(TestBed.inject(ToastService), 'show');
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

  /** Lets a promise chain started by an answer run to its end, then renders. */
  async function flush(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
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

  /** The dialog named `name`, or null. */
  function findDialog(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"]')].find(
        (candidate) => labelledBy(candidate) === name,
      ) ?? null
    );
  }

  /** The dialog named `name`, or a failed test that names what is missing. */
  function dialog(name: string): HTMLElement {
    const found = findDialog(name);
    if (!found) {
      throw new Error(`No dialog named "${name}" is shown`);
    }
    return found;
  }

  /** The New item form. */
  function form(): HTMLElement {
    return dialog(FORM_HEADING);
  }

  /** The button inside `container` whose accessible name is `name`, or null. */
  function findButton(container: Element, name: string): HTMLButtonElement | null {
    return (
      [...container.querySelectorAll('button')].find((candidate) => nameOf(candidate) === name) ??
      null
    );
  }

  function button(container: Element, name: string): HTMLButtonElement {
    const found = findButton(container, name);
    if (!found) {
      throw new Error(`No button "${name}" in the dialog`);
    }
    return found;
  }

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await settle();
  }

  async function type(field: HTMLInputElement, value: string): Promise<void> {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  /** A field's accessible name: `aria-label`, else `aria-labelledby`, else its `<label>`s. */
  function fieldName(candidate: HTMLInputElement): string {
    const labels = [...(candidate.labels ?? [])].map((label) => text(label)).join(' ');
    return candidate.getAttribute('aria-label') ?? (labelledBy(candidate) || labels);
  }

  /** The search field of the picker, named "Search items" by its visible label. */
  function searchField(): HTMLInputElement {
    const found = [...dialog(PICKER_HEADING).querySelectorAll('input')].filter(
      (candidate) => fieldName(candidate) === 'Search items',
    );
    if (found.length !== 1) {
      throw new Error(
        `Expected one field named "Search items" in the picker, found ${found.length}`,
      );
    }
    return found[0];
  }

  /** Taps **Add new item** in the picker. */
  async function addNewItem(): Promise<void> {
    await click(button(dialog(PICKER_HEADING), ADD_BUTTON));
  }

  /** The rows of the picker: one checkbox each. */
  function rows(): HTMLElement[] {
    return [...dialog(PICKER_HEADING).querySelectorAll<HTMLElement>('[role="checkbox"]')];
  }

  /** The name a row shows: the first of `ROW_NAMES` its text holds, so "Gutter cleaning (saved)" wins over its part. */
  function rowName(candidate: HTMLElement): string {
    return (
      ROW_NAMES.find((name) => text(candidate).includes(name)) ?? `unknown row "${text(candidate)}"`
    );
  }

  /** The row named `name`. */
  function row(name: string): HTMLElement {
    const found = rows().filter((candidate) => rowName(candidate) === name);
    if (found.length !== 1) {
      throw new Error(`Expected one row "${name}", found ${found.length}`);
    }
    return found[0];
  }

  /** The names of the shown rows, in order. */
  function rowNames(): string[] {
    return rows().map(rowName);
  }

  /** The names of the ticked rows, in the order shown. */
  function ticked(): string[] {
    return rows()
      .filter((candidate) => candidate.getAttribute('aria-checked') === 'true')
      .map(rowName);
  }

  /** Add new item is inactive: `aria-disabled="true"`, still in the Tab order and read as dimmed. */
  function addNewInactive(): boolean {
    return button(dialog(PICKER_HEADING), ADD_BUTTON).getAttribute('aria-disabled') === 'true';
  }

  async function tapRow(name: string): Promise<void> {
    await click(row(name));
  }

  /** Taps Save (or Cancel) of the picker. */
  async function pickerButton(name: 'Save' | 'Cancel'): Promise<void> {
    await click(button(dialog(PICKER_HEADING), name));
  }

  /** The picker with `items` open, a search typed when given, and the New item form open. */
  async function openForm(
    items: readonly PickerItem[] = ITEMS,
    searchText?: string,
  ): Promise<void> {
    await open(items);
    if (searchText !== undefined) {
      await type(searchField(), searchText);
    }
    await addNewItem();
  }

  /** The form's field whose `<label>` starts with `label` (the required mark aside). */
  function field(label: string): HTMLInputElement {
    const found = [...form().querySelectorAll('label')].find((candidate) =>
      text(candidate).startsWith(label),
    );
    const control = found?.control;
    if (!(control instanceof HTMLInputElement)) {
      throw new Error(`No field labelled "${label}" in the form`);
    }
    return control;
  }

  function nameField(): HTMLInputElement {
    return field('Item name');
  }

  function priceField(): HTMLInputElement {
    return field('Unit price');
  }

  /** The radios of the group whose legend is `legend`, each with its label and whether it is checked. */
  function radioStates(legend: string): [string, boolean][] {
    const group = [...form().querySelectorAll('fieldset')].find(
      (candidate) => text(candidate.querySelector('legend') ?? candidate) === legend,
    );
    if (!group) {
      throw new Error(`No group "${legend}" in the form`);
    }
    return [...group.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((radio) => [
      text(radio.closest('label') ?? radio),
      radio.checked,
    ]);
  }

  /** The radio labelled `label`. */
  function radio(label: string): HTMLInputElement {
    const found = [...form().querySelectorAll<HTMLInputElement>('input[type="radio"]')].find(
      (candidate) => text(candidate.closest('label') ?? candidate) === label,
    );
    if (!found) {
      throw new Error(`No radio "${label}" in the form`);
    }
    return found;
  }

  /**
   * The accessible name of a checkbox: `aria-label`, `aria-labelledby`, its `<label>`s for a native one, or its own
   * text for a `role="checkbox"` element (as the item row is named).
   */
  function checkboxName(candidate: HTMLElement): string {
    if (candidate instanceof HTMLInputElement) {
      const labels = [...(candidate.labels ?? [])].map((label) => text(label)).join(' ');
      return candidate.getAttribute('aria-label') ?? (labelledBy(candidate) || labels);
    }
    return candidate.getAttribute('aria-label') ?? (labelledBy(candidate) || text(candidate));
  }

  /** The **Save to My Items** checkbox: a native checkbox or an element with `role="checkbox"`. */
  function saveToMyItems(): HTMLElement {
    const found = [
      ...form().querySelectorAll<HTMLElement>('input[type="checkbox"], [role="checkbox"]'),
    ].filter((candidate) => checkboxName(candidate).includes(SAVE_TO_MY_ITEMS));
    if (found.length !== 1) {
      throw new Error(`Expected one checkbox "${SAVE_TO_MY_ITEMS}", found ${found.length}`);
    }
    return found[0];
  }

  function isChecked(checkbox: HTMLElement): boolean {
    return checkbox instanceof HTMLInputElement
      ? checkbox.checked
      : checkbox.getAttribute('aria-checked') === 'true';
  }

  /** The card Save to My Items sits on. It is a look (light blue, bold label), so found by its class `card`. */
  function saveCard(): HTMLElement {
    const card = saveToMyItems().closest<HTMLElement>('.card');
    if (!card || !form().contains(card)) {
      throw new Error(`No card around "${SAVE_TO_MY_ITEMS}" in the form`);
    }
    return card;
  }

  /** The shell's polite live region with the toast `message` in it, or null. */
  function toastWith(message: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="status"][aria-live="polite"]')].find(
        (candidate) => text(candidate).includes(message),
      ) ?? null
    );
  }

  async function uncheckSaveToMyItems(): Promise<void> {
    await click(saveToMyItems());
    expect(isChecked(saveToMyItems())).toBe(false);
  }

  /** Fills every field with valid values. */
  async function fillValid(typed: Typed = TYPED): Promise<void> {
    await type(nameField(), typed.name);
    await type(priceField(), typed.price);
    await click(radio(typed.type));
    await click(radio(typed.taxStatus));
  }

  /** Taps Save as a finger does: the focus moves to the button first, so a focus check can't pass by chance. */
  async function save(): Promise<void> {
    const submit = button(form(), 'Save');
    submit.focus();
    await click(submit);
  }

  /** Esc as a keyboard sends it: to the focused element inside the form, else to the form. */
  async function pressEscape(): Promise<void> {
    const active = document.activeElement;
    const target = active instanceof HTMLElement && form().contains(active) ? active : form();
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
  }

  /** Taps the scrim of the form's sheet. It has no role or name, so it is the one element found by its class. */
  async function tapFormScrim(): Promise<void> {
    const scrim = form().parentElement?.querySelector<HTMLElement>(':scope > .scrim');
    if (!scrim) {
      throw new Error('No scrim behind the form');
    }
    await click(scrim);
  }

  /** The three ways to close the form from inside it. */
  const CLOSE_WAYS: [string, () => Promise<void>][] = [
    ['Cancel', () => click(button(form(), 'Cancel'))],
    ['✕', () => click(button(form(), 'Close'))],
    ['Esc', () => pressEscape()],
  ];

  /** The "Discard changes?" question, wherever it shows, or null. */
  function discardQuestion(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"], [role="dialog"]')].find(
        (candidate) =>
          text(candidate).includes(DISCARD_QUESTION) &&
          findButton(candidate, 'Discard') !== null &&
          findButton(candidate, 'Keep editing') !== null,
      ) ?? null
    );
  }

  function mustDiscardQuestion(): HTMLElement {
    const found = discardQuestion();
    if (!found) {
      throw new Error(`No "${DISCARD_QUESTION}" with Discard and Keep editing is shown`);
    }
    return found;
  }

  /**
   * The picker is back as the Provider left it: the dialog "Add item" with the focus inside it, no form, the search
   * text kept.
   */
  function expectBackInPicker(searchText: string): void {
    expect(dialog(PICKER_HEADING)).toBeTruthy();
    expect(findDialog(FORM_HEADING)).toBeNull();
    expect(searchField().value).toBe(searchText);
    expect(dialog(PICKER_HEADING).contains(document.activeElement)).toBe(true);
    expect(pickerShown()).toBe(true);
  }

  /**
   * After the form's Save: the picker is back with nothing returned yet, the search cleared and the new item `name` as
   * the first row, right under Add new item, ticked (the BA's answer of 2 Dec).
   */
  function expectBackWithNewItem(name: string): void {
    expect(findDialog(FORM_HEADING)).toBeNull();
    expect(pickerShown()).toBe(true);
    expect(results()).toStrictEqual([]);
    expect(searchField().value).toBe('');
    const first = rows()[0];
    expect(first).toBe(row(name));
    expect(first.getAttribute('aria-checked')).toBe('true');
    const addNew = button(dialog(PICKER_HEADING), ADD_BUTTON);
    const controls = [...dialog(PICKER_HEADING).querySelectorAll('button, [role="checkbox"]')];
    expect(controls.indexOf(first)).toBe(controls.indexOf(addNew) + 1);
  }

  /**
   * The empty New item form in place of the picker: empty fields, no Type or Tax status, both helpers, Save to My
   * Items checked with its hint, Cancel and Save, no Delete item and no banner.
   */
  function expectEmptyForm(): void {
    expect(form()).toBeTruthy();
    expect(findDialog(PICKER_HEADING)).toBeNull();
    expect(nameField().value).toBe('');
    expect(priceField().value).toBe('');
    expect(radioStates('Type')).toEqual([
      ['Service', false],
      ['Material', false],
    ]);
    expect(radioStates('Tax status')).toEqual([
      ['Taxable', false],
      ['Not taxable', false],
    ]);
    const formText = text(form());
    expect(formText).toContain(NAME_HELPER);
    expect(formText).toContain(PRICE_HELPER);
    expect(isChecked(saveToMyItems())).toBe(true);
    expect(formText).toContain(SAVE_TO_MY_ITEMS_HINT);
    expect(formText).not.toContain(SAVE_NETWORK_ERROR_MESSAGE);
    expect(findButton(form(), 'Cancel')).not.toBeNull();
    expect(findButton(form(), 'Save')).not.toBeNull();
    expect(findButton(form(), 'Delete item')).toBeNull();
  }

  describe('the form', () => {
    it('opens on Add new item with nothing selected: empty fields, no Type or Tax status, both helpers and Save to My Items checked', async () => {
      await openForm();

      expectEmptyForm();
      expect(results()).toStrictEqual([]);
      expect(createItem).not.toHaveBeenCalled();
    });

    it('opens the same form from an empty catalog', async () => {
      await open([]);
      expect(text(dialog(PICKER_HEADING))).toContain('No items yet.');

      await addNewItem();

      expectEmptyForm();
      expect(results()).toStrictEqual([]);
    });

    it('puts Save to My Items, ticked, on its own card with its label and hint', async () => {
      await openForm();

      const card = saveCard();
      expect(card.contains(saveToMyItems())).toBe(true);
      expect(text(card)).toContain(SAVE_TO_MY_ITEMS);
      expect(text(card)).toContain(SAVE_TO_MY_ITEMS_HINT);
      expect(isChecked(saveToMyItems())).toBe(true);
    });

    it('unticks Save to My Items on a tap on the card and ticks it on the next; the card stays when unticked', async () => {
      await openForm();
      const card = saveCard();

      await click(card);
      expect(isChecked(saveToMyItems())).toBe(false);
      expect(saveCard()).toBe(card);

      await click(card);
      expect(isChecked(saveToMyItems())).toBe(true);
    });

    it('does not carry the search text into Item name', async () => {
      await openForm(ITEMS, NEW_NAME);

      expect(nameField().value).toBe('');
    });

    it('Save on the empty form sends and returns nothing, shows the four errors and focuses Item name', async () => {
      await openForm();

      await save();
      await flush();

      expect(createItem).not.toHaveBeenCalled();
      const formText = text(form());
      expect(formText).toContain(NAME_REQUIRED);
      expect(formText).toContain(PRICE_REQUIRED);
      expect(formText).toContain(TYPE_REQUIRED);
      expect(formText).toContain(TAX_STATUS_REQUIRED);
      expect(document.activeElement).toBe(nameField());
      expect(results()).toStrictEqual([]);
      expect(pickerShown()).toBe(true);
    });
  });

  describe('save', () => {
    it('checked: sends the item once and, after the answer, shows the saved item ticked in the picker; Save returns it', async () => {
      const answer = new Subject<CatalogItem>();
      createItem.mockReturnValueOnce(answer);
      await openForm();
      await fillValid();

      await save();
      await flush();

      expect(createItem).toHaveBeenCalledTimes(1);
      expect(createItem).toHaveBeenCalledWith(SENT);
      expect(form()).toBeTruthy();
      expect(results()).toStrictEqual([]);

      answer.next(CREATED);
      answer.complete();
      await flush();

      expectBackWithNewItem(CREATED.name);
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_SAVED] }]);
      expect(pickerShown()).toBe(false);
    });

    it('unchecked: sends nothing and shows the typed item ticked in the picker; Save returns it', async () => {
      await openForm();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();

      await save();
      await flush();

      expect(createItem).not.toHaveBeenCalled();
      expectBackWithNewItem(RETURNED_ONE_TIME.name);
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_ONE_TIME] }]);
      expect(pickerShown()).toBe(false);
    });

    it('checked: shows "Saved to My Items." once, politely, with a check icon and no button, for 6 s', async () => {
      await openForm();
      await fillValid();

      await save();
      await flush();

      expectBackWithNewItem(CREATED.name);
      expect(showToast.mock.calls).toEqual([[SAVED_TO_MY_ITEMS]]);
      const toast = toastWith(SAVED_TO_MY_ITEMS);
      if (!toast) {
        throw new Error(`No "${SAVED_TO_MY_ITEMS}" in a polite live region`);
      }
      expect(toast.querySelectorAll('svg').length).toBe(1);
      expect(toast.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(toast.querySelector('button, a')).toBeNull();
      // The toast service hides it after this long ("lasts 6 seconds" in toast.service.spec.ts).
      expect(TOAST_DURATION_MS).toBe(6000);
    });

    it('unchecked: shows no toast', async () => {
      await openForm();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();

      await save();
      await flush();

      expectBackWithNewItem(RETURNED_ONE_TIME.name);
      expect(showToast).not.toHaveBeenCalled();
      expect(toastWith(SAVED_TO_MY_ITEMS)).toBeNull();
    });

    it('checked and no connection: "Couldn\'t save…" with Try again, what was typed stays and nothing is returned until Try again saves', async () => {
      createItem.mockReturnValueOnce(NETWORK());
      await openForm();
      await fillValid();

      await save();
      await flush();

      expect(text(form())).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(nameField().value.trim()).toBe(NEW_NAME);
      expect(priceField().value).toMatch(/^120(\.00)?$/);
      expect(radio('Service').checked).toBe(true);
      expect(radio('Taxable').checked).toBe(true);
      expect(isChecked(saveToMyItems())).toBe(true);
      expect(results()).toStrictEqual([]);
      expect(pickerShown()).toBe(true);

      await click(button(form(), 'Try again'));
      await flush();

      expect(createItem).toHaveBeenCalledTimes(2);
      expect(createItem.mock.calls[1][0]).toEqual(SENT);
      expectBackWithNewItem(CREATED.name);
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_SAVED] }]);
      expect(pickerShown()).toBe(false);
    });

    it('after a failed save, unchecking the box and Save returns the typed item without sending again', async () => {
      createItem.mockReturnValueOnce(NETWORK());
      await openForm();
      await fillValid();
      await save();
      await flush();
      expect(text(form())).toContain(SAVE_NETWORK_ERROR_MESSAGE);

      await uncheckSaveToMyItems();
      await save();
      await flush();

      expect(createItem).toHaveBeenCalledTimes(1);
      expectBackWithNewItem(NEW_NAME);
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_TYPED] }]);
      expect(pickerShown()).toBe(false);
    });

    it('a second Save while the first is on its way sends nothing and one item is added', async () => {
      const answer = new Subject<CatalogItem>();
      createItem.mockReturnValueOnce(answer);
      await openForm();
      await fillValid();

      await save();
      await flush();
      // A tap on Save (disabled while saving) and a submit that ignores the button, such as the keyboard's Go key.
      await click(button(form(), 'Save'));
      const formElement = form().closest('form');
      if (!formElement) {
        throw new Error('The Add new item fields are not in a <form>');
      }
      formElement.requestSubmit();
      await flush();

      expect(createItem).toHaveBeenCalledTimes(1);
      expect(results()).toStrictEqual([]);

      answer.next(CREATED);
      answer.complete();
      await flush();

      expectBackWithNewItem(CREATED.name);
      expect(rows()).toHaveLength(ITEMS.length + 1);
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_SAVED] }]);
    });
  });

  describe("back in the picker after Save (the BA's answer of 2 Dec)", () => {
    it('checked: keeps the earlier ticks, ticks the saved item and Save returns them all in tap order', async () => {
      await open(ITEMS);
      await tapRow(PIPE.name);
      await tapRow(AC_REPAIR.name);
      await addNewItem();
      await fillValid();

      await save();
      await flush();

      expectBackWithNewItem(CREATED.name);
      expect(ticked()).toEqual([CREATED.name, AC_REPAIR.name, PIPE.name]);
      expect(showToast.mock.calls).toEqual([[SAVED_TO_MY_ITEMS]]);

      await pickerButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PIPE), returned(AC_REPAIR), RETURNED_SAVED] },
      ]);
      expect(pickerShown()).toBe(false);
    });

    it('unchecked: keeps the earlier ticks, ticks the typed item and Save returns them all in tap order', async () => {
      await open(ITEMS);
      await tapRow(AC_REPAIR.name);
      await addNewItem();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();

      await save();
      await flush();

      expectBackWithNewItem(RETURNED_ONE_TIME.name);
      expect(ticked()).toEqual([RETURNED_ONE_TIME.name, AC_REPAIR.name]);
      expect(showToast).not.toHaveBeenCalled();

      await pickerButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(AC_REPAIR), RETURNED_ONE_TIME] },
      ]);
    });

    it('shows the new items above My Items, newest first, with the search cleared', async () => {
      await open(ITEMS);
      await type(searchField(), 'pipe');
      await tapRow(PIPE.name);
      await addNewItem();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();
      await save();
      await flush();

      expectBackWithNewItem(RETURNED_ONE_TIME.name);
      expect(rowNames()).toEqual([RETURNED_ONE_TIME.name, AC_REPAIR.name, PIPE.name]);

      await addNewItem();
      await fillValid();
      await save();
      await flush();

      expectBackWithNewItem(CREATED.name);
      expect(rowNames()).toEqual([CREATED.name, RETURNED_ONE_TIME.name, AC_REPAIR.name, PIPE.name]);
      await pickerButton('Save');
      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PIPE), RETURNED_ONE_TIME, RETURNED_SAVED] },
      ]);
    });

    it('lets a search find the new item, which stays ticked', async () => {
      await open(ITEMS);
      await addNewItem();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();
      await save();
      await flush();

      await type(searchField(), 'haul');

      expect(rowNames()).toEqual([RETURNED_ONE_TIME.name]);
      expect(ticked()).toEqual([RETURNED_ONE_TIME.name]);
      await type(searchField(), 'pipe');
      expect(rowNames()).toEqual([PIPE.name]);
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_ONE_TIME] }]);
    });

    it('shows a new item from an empty My Items in place of "No items yet."', async () => {
      await open([]);
      await addNewItem();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();
      await save();
      await flush();

      expectBackWithNewItem(RETURNED_ONE_TIME.name);
      expect(text(dialog(PICKER_HEADING))).not.toContain('No items yet.');
      await pickerButton('Save');
      expect(results()).toStrictEqual([{ kind: 'added', items: [RETURNED_ONE_TIME] }]);
    });

    it('unticking the new item keeps it in the list, unticked; ticked again it goes to the end of the order', async () => {
      await open(ITEMS);
      await addNewItem();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();
      await save();
      await flush();
      await tapRow(PIPE.name);

      await tapRow(RETURNED_ONE_TIME.name);

      expect(rowNames()).toEqual([RETURNED_ONE_TIME.name, AC_REPAIR.name, PIPE.name]);
      expect(ticked()).toEqual([PIPE.name]);

      await tapRow(RETURNED_ONE_TIME.name);
      await pickerButton('Save');

      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(PIPE), RETURNED_ONE_TIME] },
      ]);
    });

    it.each(CLOSE_WAYS)(
      '%s on the form without saving keeps the ticks and the search, and adds nothing',
      async (_way, closeForm) => {
        await open(ITEMS);
        await tapRow(AC_REPAIR.name);
        await type(searchField(), 'pipe');
        await addNewItem();

        await closeForm();

        expectBackInPicker('pipe');
        expect(rowNames()).toEqual([PIPE.name]);
        await type(searchField(), '');
        expect(rowNames()).toEqual([AC_REPAIR.name, PIPE.name]);
        expect(ticked()).toEqual([AC_REPAIR.name]);
        await pickerButton('Save');
        expect(results()).toStrictEqual([{ kind: 'added', items: [returned(AC_REPAIR)] }]);
      },
    );

    it('Discard keeps the ticks and adds nothing', async () => {
      await open(ITEMS);
      await tapRow(PIPE.name);
      await addNewItem();
      await type(nameField(), TYPED.name);
      await click(button(form(), 'Cancel'));

      await click(button(mustDiscardQuestion(), 'Discard'));

      expectBackInPicker('');
      expect(rowNames()).toEqual([AC_REPAIR.name, PIPE.name]);
      expect(ticked()).toEqual([PIPE.name]);
    });

    it('Cancel in the picker after a new item returns closed and nothing else', async () => {
      await open(ITEMS);
      await addNewItem();
      await fillValid();
      await save();
      await flush();

      await pickerButton('Cancel');

      expect(results()).toStrictEqual([{ kind: 'closed' }]);
      expect(pickerShown()).toBe(false);
    });
  });

  describe('limit', () => {
    it('with room for 2, one tick and one new item refuse the next tick and make Add new item inactive', async () => {
      await open(ITEMS, 2);
      await tapRow(AC_REPAIR.name);
      await addNewItem();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();
      await save();
      await flush();
      expectBackWithNewItem(RETURNED_ONE_TIME.name);
      expect(addNewInactive()).toBe(true);

      await tapRow(PIPE.name);

      expect(ticked()).toEqual([RETURNED_ONE_TIME.name, AC_REPAIR.name]);
      expect(text(dialog(PICKER_HEADING))).toContain(LIMIT_TEXT);

      await pickerButton('Save');
      expect(results()).toStrictEqual([
        { kind: 'added', items: [returned(AC_REPAIR), RETURNED_ONE_TIME] },
      ]);
    });

    it('at the limit, a tap on Add new item shows "An estimate can have up to 20 items." and opens nothing', async () => {
      await open(ITEMS, 2);
      await tapRow(AC_REPAIR.name);
      await tapRow(PIPE.name);
      expect(text(dialog(PICKER_HEADING))).not.toContain(LIMIT_TEXT);

      await addNewItem();

      expect(findDialog(FORM_HEADING)).toBeNull();
      expect(text(dialog(PICKER_HEADING))).toContain(LIMIT_TEXT);
      expect(results()).toStrictEqual([]);
    });

    it('lists the new item unticked, with the limit text, when the room was lowered while the form was open', async () => {
      await open(ITEMS, 1);
      await addNewItem();
      fixture.componentInstance.roomLeft.set(0);
      await settle();
      await fillValid(TYPED_ONE_TIME);
      await uncheckSaveToMyItems();

      await save();
      await flush();

      expect(rowNames()[0]).toBe(RETURNED_ONE_TIME.name);
      expect(ticked()).toEqual([]);
      expect(text(dialog(PICKER_HEADING))).toContain(LIMIT_TEXT);
      await pickerButton('Save');
      expect(results()).toStrictEqual([]);
    });

    it.each([0, -1])(
      'with room %i, nothing ticks and a tap on Add new item opens nothing',
      async (room) => {
        await open(ITEMS, room);
        expect(addNewInactive()).toBe(true);

        await tapRow(AC_REPAIR.name);
        await addNewItem();

        expect(ticked()).toEqual([]);
        expect(findDialog(FORM_HEADING)).toBeNull();
        expect(createItem).not.toHaveBeenCalled();
      },
    );
  });

  describe('unsaved changes', () => {
    it.each(CLOSE_WAYS)(
      '%s on a changed form asks "Discard changes?" and returns nothing',
      async (_way, closeForm) => {
        await openForm();
        await type(nameField(), TYPED.name);

        await closeForm();

        const question = mustDiscardQuestion();
        expect(findButton(question, 'Discard')).not.toBeNull();
        expect(findButton(question, 'Keep editing')).not.toBeNull();
        expect(form()).toBeTruthy();
        expect(results()).toStrictEqual([]);
      },
    );

    it.each(CLOSE_WAYS)(
      'Keep editing after %s goes back to the form with what was typed',
      async (way, closeForm) => {
        await openForm();
        await type(nameField(), TYPED.name);
        nameField().focus();
        await closeForm();

        await click(button(mustDiscardQuestion(), 'Keep editing'));

        expect(discardQuestion()).toBeNull();
        expect(nameField().value).toBe(TYPED.name);
        // The focus goes back to the field Esc was pressed in, and to Cancel after Cancel or ✕ (2.4-T7).
        expect(document.activeElement).toBe(way === 'Esc' ? nameField() : button(form(), 'Cancel'));
        expect(results()).toStrictEqual([]);
      },
    );

    it('the scrim does nothing on a changed form and goes back to the picker on an unchanged one', async () => {
      await openForm(ITEMS, 'pipe');
      await type(nameField(), TYPED.name);

      await tapFormScrim();

      expect(discardQuestion()).toBeNull();
      expect(nameField().value).toBe(TYPED.name);
      expect(results()).toStrictEqual([]);

      await type(nameField(), '');
      await tapFormScrim();

      expectBackInPicker('pipe');
      expect(results()).toStrictEqual([]);
    });

    it('opens an empty form again after a failed save, an unchecked box and Discard', async () => {
      createItem.mockReturnValueOnce(NETWORK());
      await openForm();
      await fillValid();
      await save();
      await flush();
      expect(text(form())).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      await uncheckSaveToMyItems();
      await click(button(form(), 'Cancel'));
      await click(button(mustDiscardQuestion(), 'Discard'));
      expectBackInPicker('');

      await addNewItem();

      expectEmptyForm();
      expect(results()).toStrictEqual([]);
    });

    it('Discard goes back to the picker with the search text it had and returns nothing', async () => {
      await openForm(ITEMS, NEW_NAME);
      await type(nameField(), TYPED.name);
      await click(button(form(), 'Cancel'));

      await click(button(mustDiscardQuestion(), 'Discard'));

      expect(discardQuestion()).toBeNull();
      expectBackInPicker(NEW_NAME);
      expect(text(dialog(PICKER_HEADING))).toContain("No items found for '" + NEW_NAME + "'.");
      expect(results()).toStrictEqual([]);
    });

    it.each(CLOSE_WAYS)(
      '%s on an unchanged form goes back to the picker at once, with the search text kept',
      async (_way, closeForm) => {
        await openForm(ITEMS, 'pipe');

        await closeForm();

        expect(discardQuestion()).toBeNull();
        expectBackInPicker('pipe');
        expect(results()).toStrictEqual([]);
        expect(createItem).not.toHaveBeenCalled();
      },
    );

    it('unchecking Save to My Items alone is no change: Cancel goes back at once', async () => {
      await openForm();
      await uncheckSaveToMyItems();

      await click(button(form(), 'Cancel'));

      expect(discardQuestion()).toBeNull();
      expectBackInPicker('');
      expect(results()).toStrictEqual([]);
    });
  });

  describe('Back (requestClose)', () => {
    function picker(): ItemPicker {
      return fixture.debugElement.query(By.directive(ItemPicker)).componentInstance as ItemPicker;
    }

    it('on the sheet closes the picker and returns nothing, as ✕ does', async () => {
      await open(ITEMS);

      picker().requestClose();
      await settle();

      expect(results()).toStrictEqual([{ kind: 'closed' }]);
      expect(pickerShown()).toBe(false);
    });

    it('in an unchanged New item form closes the form and brings the sheet back', async () => {
      await openForm();

      picker().requestClose();
      await settle();

      expect(findDialog(FORM_HEADING)).toBeNull();
      expect(findDialog(PICKER_HEADING)).not.toBeNull();
      expect(results()).toStrictEqual([]);
    });

    it('in a changed New item form asks "Discard changes?", and Back again is Keep editing', async () => {
      await openForm();
      await type(nameField(), TYPED.name);

      picker().requestClose();
      await settle();

      expect(discardQuestion()).not.toBeNull();
      expect(results()).toStrictEqual([]);

      picker().requestClose();
      await settle();

      expect(discardQuestion()).toBeNull();
      expect(nameField().value).toBe(TYPED.name);
    });
  });
});
