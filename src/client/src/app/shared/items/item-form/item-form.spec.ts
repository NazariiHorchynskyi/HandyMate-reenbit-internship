import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  SAVE_NETWORK_ERROR_MESSAGE,
} from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import {
  CatalogItem,
  CatalogItemType,
  CreateCatalogItemRequest,
  TaxStatus,
  UpdateCatalogItemRequest,
} from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { ItemForm } from './item-form';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';

/** The item the Edit form opens with. */
const ITEM: CatalogItem = {
  id: 'id-ac',
  name: 'AC repair',
  unitPrice: 1234.5,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 3,
};

/** What the server answers for a new item. */
const CREATED: CatalogItem = {
  id: 'id-drain',
  name: 'Drain cleaning',
  unitPrice: 150,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 0,
};

const NAME_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_required];
const NAME_TOO_LONG = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_too_long];
const NAME_INVALID = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_name_invalid];
const PRICE_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_price_required];
const PRICE_OUT_OF_RANGE = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_price_out_of_range];
const TYPE_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_type_required];
const TAX_STATUS_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Catalog_item_tax_status_required];
const CHANGED_ELSEWHERE = ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];
const RATE_LIMITED = ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded];
const NOT_FILLED_IN = ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed];

const NAME_HELPER = 'The name of your service or material.';
const PRICE_HELPER = 'The price your customer pays.';
const COULD_NOT_LOAD = "Couldn't load. Check your signal and try again.";
const EDIT_HINT =
  'Changes in My Items are not transferred to estimates and invoices already created.';

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

const NETWORK = () => throwError(() => new SwaggerException('Network', 0, '', {}, null));

describe('ItemForm', () => {
  let fixture: ComponentFixture<ItemForm>;
  let createItem: Mock<(body: CreateCatalogItemRequest) => Observable<CatalogItem>>;
  let updateItem: Mock<(id: string, body: UpdateCatalogItemRequest) => Observable<CatalogItem>>;
  let getItem: Mock<(id: string) => Observable<CatalogItem>>;
  let toast: ToastService;
  let savedEvents: CatalogItem[];
  let closedEvents: number;
  let goneEvents: number;
  let deleteEvents: number;

  beforeEach(() => {
    createItem = vi.fn(() => of(CREATED));
    updateItem = vi.fn();
    getItem = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CatalogItemService,
          useValue: { list: vi.fn(), create: createItem, update: updateItem, get: getItem },
        },
        ToastService,
      ],
    });
    toast = TestBed.inject(ToastService);
    savedEvents = [];
    closedEvents = 0;
    goneEvents = 0;
    deleteEvents = 0;
  });

  /** Builds the form: Add without an item, Edit with one. */
  async function create(item?: CatalogItem): Promise<void> {
    fixture = TestBed.createComponent(ItemForm);
    if (item) {
      fixture.componentRef.setInput('item', item);
    }
    fixture.componentInstance.saved.subscribe((value) => savedEvents.push(value));
    fixture.componentInstance.closed.subscribe(() => closedEvents++);
    fixture.componentInstance.gone.subscribe(() => goneEvents++);
    fixture.componentInstance.deleteRequested.subscribe(() => deleteEvents++);
    fixture.detectChanges();
    await settle();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  /** The element, or a failed test that names what is missing (so no test passes against an empty form). */
  function must<T extends Element>(selector: string): T {
    const element = query<T>(selector);
    if (element === null) {
      throw new Error(`No ${selector} in the form`);
    }
    return element;
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.trim();
  }

  function nameInput(): HTMLInputElement {
    return must<HTMLInputElement>('input#item-name');
  }

  function priceInput(): HTMLInputElement {
    return must<HTMLInputElement>('app-money-field input#item-price');
  }

  /** The radios of a group: `item-type` or `item-tax-status`. */
  function radios(group: string): HTMLInputElement[] {
    const found = [
      ...root().querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${group}"]`),
    ];
    if (found.length === 0) {
      throw new Error(`No radios named ${group} in the form`);
    }
    return found;
  }

  function radio(group: string, value: string): HTMLInputElement {
    const found = radios(group).find((r) => r.value === value);
    if (found === undefined) {
      throw new Error(`No ${value} radio in ${group}`);
    }
    return found;
  }

  /** What each radio of a group is called on screen, and whether it is checked. */
  function radioStates(group: string): [string, boolean][] {
    return radios(group).map((r) => {
      const label = r.closest('label') ?? (r.id ? query(`label[for="${r.id}"]`) : null);
      return [label?.textContent?.trim() ?? '', r.checked];
    });
  }

  function fieldsetOf(group: string): HTMLFieldSetElement {
    const fieldset = radios(group)[0].closest('fieldset');
    if (fieldset === null) {
      throw new Error(`The ${group} radios are not in a fieldset`);
    }
    return fieldset;
  }

  function button(label: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  }

  function mustButton(label: string): HTMLButtonElement {
    const found = button(label);
    if (found === undefined) {
      throw new Error(`No ${label} button in the form`);
    }
    return found;
  }

  function errorText(field: 'name' | 'price' | 'type' | 'tax-status'): string | undefined {
    return text(`#item-${field}-error`);
  }

  function banner(): HTMLElement | null {
    return query<HTMLElement>('app-banner');
  }

  /** A button of the banner, or a failed test that names what is missing. */
  function bannerButton(label: string): HTMLButtonElement {
    const found = [...(banner()?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent?.trim() === label,
    );
    if (found === undefined) {
      throw new Error(`No ${label} button in the banner`);
    }
    return found;
  }

  function describedBy(element: Element): string[] {
    return (element.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id !== '');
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

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await settle();
  }

  async function type(field: HTMLInputElement, value: string): Promise<void> {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  /** Taps Save as a finger does: the focus moves to the button first, so a focus check after Save can't pass by chance. */
  async function save(): Promise<void> {
    const submit = mustButton('Save');
    submit.focus();
    await click(submit);
  }

  async function tapScrim(): Promise<void> {
    await click(must<HTMLElement>('.scrim'));
  }

  async function pressEscape(): Promise<void> {
    must('[role="dialog"]').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await settle();
  }

  /** The three ways to close the form from inside it. */
  const CLOSE_WAYS: [string, () => Promise<void>][] = [
    ['Cancel', () => click(mustButton('Cancel'))],
    ['✕', () => click(must<HTMLButtonElement>('[role="dialog"] button.close'))],
    ['Esc', () => pressEscape()],
  ];

  /** The close ways and the scrim, which closes only a form with nothing to lose. */
  const CLOSE_WAYS_AND_SCRIM: [string, () => Promise<void>][] = [
    ...CLOSE_WAYS,
    ['the scrim', () => tapScrim()],
  ];

  /** Fills every field of the Add form with valid values. */
  async function fillValid(): Promise<void> {
    await type(nameInput(), '  Drain cleaning  ');
    await type(priceInput(), '150');
    await click(radio('item-type', CatalogItemType.Service));
    await click(radio('item-tax-status', TaxStatus.Taxable));
  }

  describe('fields and texts', () => {
    it('Add: a sheet titled "New item" with Item name, Unit price, Type and Tax status in this order, all empty, and no Delete item', async () => {
      await create();

      expect(text('[role="dialog"] h2')).toBe('New item');
      const order = [
        nameInput(),
        priceInput(),
        fieldsetOf('item-type'),
        fieldsetOf('item-tax-status'),
      ];
      for (let i = 1; i < order.length; i++) {
        expect(
          order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      expect(must('label[for="item-name"]').textContent).toContain('Item name');
      expect(must('label[for="item-price"]').textContent).toContain('Unit price');
      expect(fieldsetOf('item-type').querySelector('legend')?.textContent?.trim()).toBe('Type');
      expect(fieldsetOf('item-tax-status').querySelector('legend')?.textContent?.trim()).toBe(
        'Tax status',
      );

      expect(nameInput().value).toBe('');
      expect(priceInput().value).toBe('');
      expect(radioStates('item-type')).toEqual([
        ['Service', false],
        ['Material', false],
      ]);
      expect(radioStates('item-tax-status')).toEqual([
        ['Taxable', false],
        ['Not taxable', false],
      ]);
      expect(button('Delete item')).toBeUndefined();
      expect(mustButton('Cancel').closest('.footer')).not.toBeNull();
      expect(mustButton('Save').closest('.footer')).not.toBeNull();
    });

    it('Add: shows the helper texts under Item name and Unit price, each read with its field', async () => {
      await create();

      expect(text('#item-name-helper')).toBe(NAME_HELPER);
      expect(text('#item-price-helper')).toBe(PRICE_HELPER);
      expect(describedBy(nameInput())).toContain('item-name-helper');
      expect(describedBy(priceInput())).toContain('item-price-helper');
      expect(query('#item-price-hint')).toBeNull();
      expect(root().textContent).not.toContain(EDIT_HINT);
    });

    it('Edit: a sheet titled "Edit item" filled with the item, the change hint instead of the price helper, no name helper, and Delete item after the fields', async () => {
      await create(ITEM);

      expect(text('[role="dialog"] h2')).toBe('Edit item');
      expect(nameInput().value).toBe('AC repair');
      expect(priceInput().value).toBe('1,234.50');
      expect(radioStates('item-type')).toEqual([
        ['Service', true],
        ['Material', false],
      ]);
      expect(radioStates('item-tax-status')).toEqual([
        ['Taxable', true],
        ['Not taxable', false],
      ]);

      expect(text('#item-price-hint')).toBe(EDIT_HINT);
      expect(describedBy(priceInput())).toContain('item-price-hint');
      expect(query('#item-price-helper')).toBeNull();
      expect(query('#item-name-helper')).toBeNull();
      expect(root().textContent).not.toContain(NAME_HELPER);
      expect(root().textContent).not.toContain(PRICE_HELPER);

      const remove = mustButton('Delete item');
      expect(remove.closest('.footer')).toBeNull();
      expect(
        fieldsetOf('item-tax-status').compareDocumentPosition(remove) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it.each([
      ['a Type radio', 'item-type', CatalogItemType.Service],
      ['a Tax status radio', 'item-tax-status', TaxStatus.Taxable],
    ])('Enter on %s does nothing, also on a filled form', async (_, group, value) => {
      await create();
      await fillValid();
      const target = radio(group, value);
      target.focus();

      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      target.dispatchEvent(enter);
      await flush();

      expect(enter.defaultPrevented).toBe(true);
      expect(createItem).not.toHaveBeenCalled();
      expect(savedEvents).toHaveLength(0);
      expect(closedEvents).toBe(0);
    });

    it('Edit: Delete item emits deleteRequested, sends nothing and does not close', async () => {
      await create(ITEM);

      await click(mustButton('Delete item'));

      expect(deleteEvents).toBe(1);
      expect(updateItem).not.toHaveBeenCalled();
      expect(closedEvents).toBe(0);
      expect(savedEvents).toHaveLength(0);
    });

    describe('after a failed delete (the page sets deleteFailed)', () => {
      const DELETE_FAILED = "Couldn't delete. Check your signal and try again.";

      it('shows the danger banner at the top with Try again, which emits deleteRetried; while it is on its way it shows a spinner and Delete item waits', async () => {
        await create(ITEM);
        let retried = 0;
        fixture.componentInstance.deleteRetried.subscribe(() => retried++);

        fixture.componentRef.setInput('deleteFailed', true);
        await settle();

        expect(banner()?.classList).toContain('banner-danger');
        expect(text('app-banner .text')).toBe(DELETE_FAILED);
        expect(must('.column').firstElementChild).toBe(banner());

        await click(bannerButton('Try again'));
        expect(retried).toBe(1);

        fixture.componentRef.setInput('deleteRetrying', true);
        await settle();
        expect(bannerButton('Try again').getAttribute('aria-busy')).toBe('true');
        expect(mustButton('Delete item').disabled).toBe(true);
      });

      it('takes the place of a save banner: one banner at a time', async () => {
        updateItem.mockReturnValue(NETWORK());
        await create(ITEM);
        await save();
        await flush();
        expect(text('app-banner .text')).toBe(SAVE_NETWORK_ERROR_MESSAGE);

        fixture.componentRef.setInput('deleteFailed', true);
        await settle();

        expect(root().querySelectorAll('app-banner')).toHaveLength(1);
        expect(text('app-banner .text')).toBe(DELETE_FAILED);
      });
    });

    it('Item name is one line of up to 100 characters; Enter in it does nothing, also on a filled form', async () => {
      await create();
      await fillValid();

      expect(nameInput().tagName).toBe('INPUT');
      expect(nameInput().type).toBe('text');
      // No `maxlength`: a longer name is kept and is too long on Save (BUG-044).
      expect(nameInput().hasAttribute('maxlength')).toBe(false);

      // jsdom never submits a form on a scripted Enter, so the test checks that the form blocks the key itself.
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      nameInput().dispatchEvent(enter);
      await flush();

      expect(enter.defaultPrevented).toBe(true);
      expect(nameInput().value.trim()).toBe('Drain cleaning');
      expect(createItem).not.toHaveBeenCalled();
      expect(savedEvents).toHaveLength(0);
      expect(closedEvents).toBe(0);
    });
  });

  describe('Save', () => {
    it('keeps a pasted name of 120 characters, says it is too long and sends nothing (BUG-044)', async () => {
      await create();
      await fillValid();
      await type(nameInput(), 'a'.repeat(120));

      await save();

      expect(nameInput().value).toHaveLength(120);
      expect(root().textContent).toContain('This is too long. Please shorten it.');
      expect(createItem).not.toHaveBeenCalled();
    });

    it('is enabled on an empty form', async () => {
      await create();

      expect(mustButton('Save').disabled).toBe(false);
    });

    it('on an empty form sends nothing, shows an error under each of the four fields, tied to its field, and focuses Item name', async () => {
      await create();

      await save();

      expect(createItem).not.toHaveBeenCalled();
      expect(errorText('name')).toBe(NAME_REQUIRED);
      expect(errorText('price')).toBe(PRICE_REQUIRED);
      expect(errorText('type')).toBe(TYPE_REQUIRED);
      expect(errorText('tax-status')).toBe(TAX_STATUS_REQUIRED);
      expect(document.activeElement).toBe(nameInput());

      expect(nameInput().getAttribute('aria-invalid')).toBe('true');
      expect(describedBy(nameInput())).toContain('item-name-error');
      expect(priceInput().getAttribute('aria-invalid')).toBe('true');
      expect(describedBy(priceInput())).toContain('item-price-error');
      expect(describedBy(fieldsetOf('item-type'))).toContain('item-type-error');
      expect(describedBy(fieldsetOf('item-tax-status'))).toContain('item-tax-status-error');
      for (const group of ['item-type', 'item-tax-status']) {
        expect(radios(group).map((r) => r.getAttribute('aria-invalid'))).toEqual(['true', 'true']);
      }
    });

    it('on Add, the errors replace the helper texts under Item name and Unit price, also for screen readers', async () => {
      await create();

      await save();

      expect(errorText('name')).toBe(NAME_REQUIRED);
      expect(errorText('price')).toBe(PRICE_REQUIRED);
      expect(query('#item-name-helper')).toBeNull();
      expect(query('#item-price-helper')).toBeNull();
      expect(describedBy(nameInput())).not.toContain('item-name-helper');
      expect(describedBy(priceInput())).not.toContain('item-price-helper');
    });

    it('with only the name filled shows errors under the other three fields and focuses Unit price', async () => {
      await create();
      await type(nameInput(), 'AC repair');

      await save();

      expect(createItem).not.toHaveBeenCalled();
      expect(errorText('name')).toBeUndefined();
      expect(errorText('price')).toBe(PRICE_REQUIRED);
      expect(errorText('type')).toBe(TYPE_REQUIRED);
      expect(errorText('tax-status')).toBe(TAX_STATUS_REQUIRED);
      expect(document.activeElement).toBe(priceInput());
    });

    it('refuses a name of spaces only', async () => {
      await create();
      await fillValid();
      await type(nameInput(), '    ');

      await save();

      expect(errorText('name')).toBe(NAME_REQUIRED);
      expect(createItem).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(nameInput());
    });

    it('refuses a name of 101 characters that got past the length limit', async () => {
      await create();
      await fillValid();
      await type(nameInput(), 'a'.repeat(101));

      await save();

      expect(errorText('name')).toBe(NAME_TOO_LONG);
      expect(createItem).not.toHaveBeenCalled();
    });

    it('Add: sends the trimmed name, the price as a number, Type and Tax status once, emits the saved item and shows no toast', async () => {
      await create();
      await fillValid();

      await save();
      await flush();

      expect(createItem).toHaveBeenCalledTimes(1);
      expect(createItem.mock.calls[0][0]).toEqual({
        name: 'Drain cleaning',
        unitPrice: 150,
        type: CatalogItemType.Service,
        taxStatus: TaxStatus.Taxable,
      });
      expect(updateItem).not.toHaveBeenCalled();
      expect(savedEvents).toEqual([CREATED]);
      expect(toast.toast()).toBeNull();
      expect(banner()).toBeNull();
    });

    it("Edit: sends the new values with the item's id and Version, emits the saved item and shows no toast", async () => {
      const answer: CatalogItem = {
        ...ITEM,
        name: 'AC repair, 2 ton',
        unitPrice: 200,
        type: CatalogItemType.Material,
        taxStatus: TaxStatus.NotTaxable,
        version: 4,
      };
      updateItem.mockReturnValue(of(answer));
      await create(ITEM);
      await type(nameInput(), ' AC repair, 2 ton ');
      await type(priceInput(), '200');
      await click(radio('item-type', CatalogItemType.Material));
      await click(radio('item-tax-status', TaxStatus.NotTaxable));

      await save();
      await flush();

      expect(updateItem).toHaveBeenCalledTimes(1);
      expect(updateItem.mock.calls[0][0]).toBe('id-ac');
      expect(updateItem.mock.calls[0][1]).toEqual({
        name: 'AC repair, 2 ton',
        unitPrice: 200,
        type: CatalogItemType.Material,
        taxStatus: TaxStatus.NotTaxable,
        version: 3,
      });
      expect(createItem).not.toHaveBeenCalled();
      expect(savedEvents).toEqual([answer]);
      expect(toast.toast()).toBeNull();
    });

    it('sends nothing for a second Save while the first is on its way', async () => {
      const pending = new Subject<CatalogItem>();
      createItem.mockReturnValue(pending);
      await create();
      await fillValid();

      await save();
      await click(mustButton('Save'));

      expect(createItem).toHaveBeenCalledTimes(1);

      pending.next(CREATED);
      pending.complete();
      await flush();
      expect(savedEvents).toEqual([CREATED]);
    });
  });

  describe('unsaved changes', () => {
    it.each(CLOSE_WAYS)(
      '%s on a changed form asks "Discard changes?" in a confirm dialog with Discard and Keep editing, and does not close',
      async (_, close) => {
        await create();
        await type(nameInput(), 'AC repair');

        await close();

        expect(closedEvents).toBe(0);
        expect(savedEvents).toHaveLength(0);
        expect(goneEvents).toBe(0);
        expect(deleteEvents).toBe(0);
        expect(discardDialog(root())).not.toBeNull();
        expect(mustButton('Discard').closest('[role="alertdialog"]')).toBe(discardDialog(root()));
        expect(mustButton('Keep editing').closest('[role="alertdialog"]')).toBe(
          discardDialog(root()),
        );
      },
    );

    it.each<[string, CatalogItem | undefined, () => Promise<void>]>([
      ['a new name on Edit', ITEM, () => type(nameInput(), 'AC repair, 2 ton')],
      ['a new price on Edit', ITEM, () => type(priceInput(), '99')],
      [
        'only a Type picked on Add',
        undefined,
        () => click(radio('item-type', CatalogItemType.Material)),
      ],
      [
        'only a new Tax status on Edit',
        ITEM,
        () => click(radio('item-tax-status', TaxStatus.NotTaxable)),
      ],
    ])('Cancel after %s asks "Discard changes?"', async (_, item, change) => {
      await create(item);

      await change();
      await click(mustButton('Cancel'));

      expect(closedEvents).toBe(0);
      expect(discardDialog(root())).not.toBeNull();
    });

    it('only spaces typed in Item name on Add are no change: Cancel closes at once', async () => {
      await create();
      await type(nameInput(), '   ');

      await click(mustButton('Cancel'));

      expect(closedEvents).toBe(1);
      expect(root().textContent).not.toContain('Discard changes?');
    });

    it('the scrim on a changed form does nothing: no question, no close, and what was typed stays', async () => {
      await create();
      await type(nameInput(), 'AC repair');

      await tapScrim();

      expect(closedEvents).toBe(0);
      expect(root().textContent).not.toContain('Discard changes?');
      expect(nameInput().value).toBe('AC repair');
    });

    it('while a save is on its way, Cancel, ✕, Esc and the scrim neither close nor ask', async () => {
      const pending = new Subject<CatalogItem>();
      createItem.mockReturnValue(pending);
      await create();
      await fillValid();
      await save();

      for (const [, close] of CLOSE_WAYS_AND_SCRIM) {
        await close();
      }

      expect(closedEvents).toBe(0);
      expect(root().textContent).not.toContain('Discard changes?');

      pending.next(CREATED);
      pending.complete();
      await flush();
      expect(savedEvents).toEqual([CREATED]);
    });

    it('Keep editing goes back to the form with what was typed; Discard closes it', async () => {
      await create();
      await type(nameInput(), 'AC repair');
      await type(priceInput(), '80');
      await click(mustButton('Cancel'));

      await click(mustButton('Keep editing'));

      expect(discardDialog(root())).toBeNull();
      expect(nameInput().value).toBe('AC repair');
      expect(priceInput().value).toBe('80');
      expect(mustButton('Save')).toBeDefined();
      expect(closedEvents).toBe(0);

      await click(mustButton('Cancel'));
      await click(mustButton('Discard'));

      expect(closedEvents).toBe(1);
      expect(createItem).not.toHaveBeenCalled();
    });

    describe.each([
      ['Add', undefined],
      ['Edit', ITEM],
    ])('an unchanged %s form', (_, item) => {
      it.each(CLOSE_WAYS_AND_SCRIM)('closes at once on %s', async (__, close) => {
        await create(item);
        // Proves the form is there, so a missing form can't pass as "closed at once".
        nameInput();

        await close();

        expect(closedEvents).toBe(1);
        expect(root().textContent).not.toContain('Discard changes?');
      });
    });
  });

  describe('save errors', () => {
    it('a network error shows "Couldn\'t save…" with Try again and keeps what was typed; Try again sends the same request again', async () => {
      createItem.mockReturnValueOnce(NETWORK());
      await create();
      await fillValid();

      await save();
      await flush();

      expect(banner()?.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(nameInput().value.trim()).toBe('Drain cleaning');
      expect(priceInput().value).toMatch(/^150(\.00)?$/);
      expect(radio('item-type', CatalogItemType.Service).checked).toBe(true);
      expect(radio('item-tax-status', TaxStatus.Taxable).checked).toBe(true);
      expect(savedEvents).toHaveLength(0);
      expect(closedEvents).toBe(0);

      await click(bannerButton('Try again'));
      await flush();

      expect(createItem).toHaveBeenCalledTimes(2);
      expect(createItem.mock.calls[1][0]).toEqual(createItem.mock.calls[0][0]);
      expect(banner()).toBeNull();
      expect(savedEvents).toEqual([CREATED]);
    });

    it('a network error on Edit: Try again sends the same update, with the same id and Version', async () => {
      const answer: CatalogItem = { ...ITEM, name: 'Typed name', version: 4 };
      updateItem.mockReturnValueOnce(NETWORK()).mockReturnValueOnce(of(answer));
      await create(ITEM);
      await type(nameInput(), 'Typed name');

      await save();
      await flush();

      expect(banner()?.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(nameInput().value).toBe('Typed name');

      await click(bannerButton('Try again'));
      await flush();

      expect(updateItem).toHaveBeenCalledTimes(2);
      expect(updateItem.mock.calls[1]).toEqual(updateItem.mock.calls[0]);
      expect(updateItem.mock.calls[1][0]).toBe('id-ac');
      expect(updateItem.mock.calls[1][1].version).toBe(3);
      expect(banner()).toBeNull();
      expect(savedEvents).toEqual([answer]);
    });

    it('a 409 shows "This was changed on another device…" with Reload, which loads the latest values; the next Save sends the new Version', async () => {
      const latest: CatalogItem = {
        ...ITEM,
        name: 'AC repair, 3 ton',
        unitPrice: 300,
        type: CatalogItemType.Material,
        taxStatus: TaxStatus.NotTaxable,
        version: 7,
      };
      updateItem.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      getItem.mockReturnValue(of(latest));
      await create(ITEM);
      await type(nameInput(), 'Typed name');

      await save();
      await flush();

      expect(banner()?.textContent).toContain(CHANGED_ELSEWHERE);
      expect(nameInput().value).toBe('Typed name');
      await click(bannerButton('Reload'));
      await flush();

      expect(getItem).toHaveBeenCalledWith('id-ac');
      expect(banner()).toBeNull();
      expect(nameInput().value).toBe('AC repair, 3 ton');
      expect(priceInput().value).toBe('300.00');
      expect(radio('item-type', CatalogItemType.Material).checked).toBe(true);
      expect(radio('item-tax-status', TaxStatus.NotTaxable).checked).toBe(true);

      updateItem.mockReturnValueOnce(of({ ...latest, version: 8 }));
      await save();
      await flush();

      expect(updateItem).toHaveBeenCalledTimes(2);
      expect(updateItem.mock.calls[1][1].version).toBe(7);
    });

    it('a 404 on Edit emits gone, with no banner', async () => {
      updateItem.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await create(ITEM);
      await type(nameInput(), 'Typed name');

      await save();
      await flush();

      expect(updateItem).toHaveBeenCalledTimes(1);
      expect(goneEvents).toBe(1);
      expect(banner()).toBeNull();
      expect(savedEvents).toHaveLength(0);
    });

    it('a 404 on Add shows the not-found text as a banner with no action, and keeps what was typed', async () => {
      createItem.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await create();
      await fillValid();

      await save();
      await flush();

      expect(banner()?.textContent).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Resource_not_found],
      );
      expect(banner()?.querySelectorAll('button')).toHaveLength(0);
      expect(goneEvents).toBe(0);
      expect(closedEvents).toBe(0);
      expect(savedEvents).toHaveLength(0);
      expect(nameInput().value).toBe('Drain cleaning');
    });

    it('a 400 with field codes shows their texts under the fields and focuses the first', async () => {
      createItem.mockReturnValue(
        throwError(() =>
          problem(400, ApiProblemDetailsCode.Validation_failed, {
            errors: [
              { field: 'name', code: ApiProblemDetailsCode.Catalog_item_name_invalid },
              { field: 'unitPrice', code: ApiProblemDetailsCode.Catalog_item_price_out_of_range },
            ],
          }),
        ),
      );
      await create();
      await fillValid();

      await save();
      await flush();

      expect(errorText('name')).toBe(NAME_INVALID);
      expect(errorText('price')).toBe(PRICE_OUT_OF_RANGE);
      expect(document.activeElement).toBe(nameInput());
      expect(savedEvents).toHaveLength(0);
    });

    it('a 500, or a 502 with no body, shows "Couldn\'t save…" with Try again, as with no connection', async () => {
      await create();
      await fillValid();

      for (const error of [
        problem(500, ApiProblemDetailsCode.Server_unexpected),
        new SwaggerException('Bad Gateway', 502, '', {}, null),
      ]) {
        createItem.mockReturnValueOnce(throwError(() => error));
        await save();
        await flush();

        expect(banner()?.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
        expect(bannerButton('Try again')).toBeDefined();
        expect(nameInput().value.trim()).toBe('Drain cleaning');
      }
      expect(savedEvents).toHaveLength(0);
      expect(closedEvents).toBe(0);
    });

    it('a 429, and a 400 with no field errors or only an unknown field, show the text of the code as a banner and keep what was typed', async () => {
      await create(ITEM);
      await type(nameInput(), 'Typed name');

      for (const [status, code, extra, message] of [
        [429, ApiProblemDetailsCode.Rate_limit_exceeded, {}, RATE_LIMITED],
        [400, ApiProblemDetailsCode.Validation_failed, {}, NOT_FILLED_IN],
        [
          400,
          ApiProblemDetailsCode.Validation_failed,
          { errors: [{ field: 'colour', code: ApiProblemDetailsCode.Catalog_item_name_invalid }] },
          NOT_FILLED_IN,
        ],
      ] as const) {
        updateItem.mockReturnValueOnce(throwError(() => problem(status, code, extra)));
        await save();
        await flush();

        expect(banner()?.textContent).toContain(message);
        expect(nameInput().value).toBe('Typed name');
        expect(errorText('name')).toBeUndefined();
      }
      expect(updateItem).toHaveBeenCalledTimes(3);
      expect(savedEvents).toHaveLength(0);
      expect(goneEvents).toBe(0);
      expect(closedEvents).toBe(0);
    });

    it('a 400 focuses the first field on screen with an error, whatever order the server sent them in', async () => {
      createItem.mockReturnValue(
        throwError(() =>
          problem(400, ApiProblemDetailsCode.Validation_failed, {
            errors: [
              { field: 'unitPrice', code: ApiProblemDetailsCode.Catalog_item_price_out_of_range },
              { field: 'name', code: ApiProblemDetailsCode.Catalog_item_name_invalid },
            ],
          }),
        ),
      );
      await create();
      await fillValid();

      await save();
      await flush();

      expect(errorText('price')).toBe(PRICE_OUT_OF_RANGE);
      expect(errorText('name')).toBe(NAME_INVALID);
      expect(document.activeElement).toBe(nameInput());
    });

    it('with "Discard changes?" showing after a failed save, the banner and its Try again are inert behind the dialog', async () => {
      createItem.mockReturnValueOnce(NETWORK());
      await create();
      await fillValid();
      await save();
      await flush();
      await click(mustButton('Cancel'));
      expect(discardDialog(root())).not.toBeNull();

      expect(bannerButton('Try again').closest('[inert]')).not.toBeNull();
      expect(createItem).toHaveBeenCalledTimes(1);
      expect(closedEvents).toBe(0);
    });

    it('with "Discard changes?" showing after a 409, the banner and its Reload are inert behind the dialog', async () => {
      updateItem.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await create(ITEM);
      await type(nameInput(), 'Typed name');
      await save();
      await flush();
      await click(mustButton('Cancel'));
      expect(discardDialog(root())).not.toBeNull();

      expect(bannerButton('Reload').closest('[inert]')).not.toBeNull();
      expect(getItem).not.toHaveBeenCalled();
      expect(closedEvents).toBe(0);
    });

    describe('Reload after a 409', () => {
      beforeEach(async () => {
        updateItem.mockReturnValueOnce(
          throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
        );
        await create(ITEM);
        await type(nameInput(), 'Typed name');
        await save();
        await flush();
      });

      it('with no connection shows "Couldn\'t load…" with Try again and keeps what was typed; Try again reads again', async () => {
        getItem.mockReturnValueOnce(NETWORK());

        await click(bannerButton('Reload'));
        await flush();

        expect(banner()?.textContent).toContain(COULD_NOT_LOAD);
        expect(banner()?.textContent).not.toContain('Reload');
        expect(nameInput().value).toBe('Typed name');

        getItem.mockReturnValueOnce(of({ ...ITEM, name: 'Back again', version: 8 }));
        await click(bannerButton('Try again'));
        await flush();

        expect(getItem).toHaveBeenCalledTimes(2);
        expect(getItem).toHaveBeenLastCalledWith('id-ac');
        expect(nameInput().value).toBe('Back again');
        expect(banner()).toBeNull();
      });

      it('that gets a 404 emits gone', async () => {
        getItem.mockReturnValue(
          throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
        );

        await click(bannerButton('Reload'));
        await flush();

        expect(getItem).toHaveBeenCalledWith('id-ac');
        expect(goneEvents).toBe(1);
        expect(savedEvents).toHaveLength(0);
      });
    });

    it('a 409 on Add shows "Something went wrong…" with Try again, which sends the same create again', async () => {
      createItem
        .mockReturnValueOnce(
          throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
        )
        .mockReturnValueOnce(of(CREATED));
      await create();
      await fillValid();

      await save();
      await flush();

      expect(banner()?.textContent).toContain(FALLBACK_ERROR_MESSAGE);
      expect(banner()?.textContent).not.toContain('Reload');
      expect(nameInput().value.trim()).toBe('Drain cleaning');

      await click(bannerButton('Try again'));
      await flush();

      expect(getItem).not.toHaveBeenCalled();
      expect(createItem).toHaveBeenCalledTimes(2);
      expect(createItem.mock.calls[1][0]).toEqual(createItem.mock.calls[0][0]);
      expect(banner()).toBeNull();
      expect(savedEvents).toEqual([CREATED]);
    });
  });
});
