import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  CreateCustomerRequest,
  CustomerAddressLabel,
  CustomerResponse,
  CustomersClient,
  SwaggerException,
  UpdateCustomerRequest,
} from '../../../api/generated/api-client';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerForm, SAVED_MESSAGE, modelOf } from './customer-form';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

function saved(overrides: Partial<CustomerResponse> = {}): CustomerResponse {
  return {
    id: ID,
    name: 'Ana Ruiz',
    email: 'ana@example.com',
    phones: ['5552345678', '7375550100'],
    addresses: [
      { text: '12 Oak St', label: CustomerAddressLabel.Home, otherLabel: undefined },
      { text: 'Back house', label: CustomerAddressLabel.Other, otherLabel: 'Cabin' },
    ],
    onSiteContactName: 'Mike',
    onSiteContactPhone: '5125550147',
    privateNotes: 'Dog is friendly',
    version: 4,
    archivedAt: undefined,
    canBeDeleted: true,
    ...overrides,
  };
}

/** A Customer with only Name and Email, as the API answers for one with nothing else filled in. */
function bare(overrides: Partial<CustomerResponse> = {}): CustomerResponse {
  return saved({
    phones: [],
    addresses: [],
    onSiteContactName: undefined,
    onSiteContactPhone: undefined,
    privateNotes: undefined,
    ...overrides,
  });
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

function fieldProblem(errors: { field: string; code: string }[]) {
  return problem(400, 'validation.failed', { errors });
}

const NETWORK = () => throwError(() => new SwaggerException('Network', 0, '', {}, null));

const NAME_INVALID = 'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! -';

describe('CustomerForm', () => {
  let fixture: ComponentFixture<CustomerForm>;
  let createCustomer: Mock<(body: CreateCustomerRequest) => Observable<CustomerResponse>>;
  let updateCustomer: Mock<
    (id: string, body: UpdateCustomerRequest) => Observable<CustomerResponse>
  >;
  let getCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let archiveCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let toast: ToastService;
  let savedEvents: CustomerResponse[];
  let closedEvents: number;
  let archivedEvents: CustomerResponse[];
  let goneEvents: number;

  beforeEach(() => {
    createCustomer = vi.fn();
    updateCustomer = vi.fn();
    getCustomer = vi.fn();
    archiveCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: CustomersClient,
          useValue: { createCustomer, updateCustomer, getCustomer, archiveCustomer },
        },
        ToastService,
      ],
    });
    toast = TestBed.inject(ToastService);
    savedEvents = [];
    closedEvents = 0;
    archivedEvents = [];
    goneEvents = 0;
  });

  function create(customer?: CustomerResponse): void {
    fixture = TestBed.createComponent(CustomerForm);
    if (customer) {
      fixture.componentRef.setInput('customer', customer);
    }
    fixture.componentInstance.saved.subscribe((value) => savedEvents.push(value));
    fixture.componentInstance.closed.subscribe(() => closedEvents++);
    fixture.componentInstance.archived.subscribe((value) => archivedEvents.push(value));
    fixture.componentInstance.gone.subscribe(() => goneEvents++);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.trim();
  }

  function input(id: string): HTMLInputElement {
    return query<HTMLInputElement>(`#customer-${id}`)!;
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  function errorText(id: string): string | undefined {
    return text(`#customer-${id}-error`);
  }

  function banner(): HTMLElement | null {
    return query('.column > app-banner');
  }

  function duplicateBanner(): HTMLElement | null {
    return query('.group > app-banner');
  }

  function checked(block: number): string | undefined {
    return radios(block).find((radio) => radio.checked)?.value;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Lets a promise chain started by a `Subject` answer run to its end, then renders. */
  async function flush(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  }

  async function type(field: HTMLInputElement | HTMLTextAreaElement, value: string): Promise<void> {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  async function click(target: Element | null | undefined): Promise<void> {
    (target as HTMLElement).click();
    await settle();
  }

  async function save(): Promise<void> {
    await click(button('Save'));
  }

  async function cancel(): Promise<void> {
    await click(button('Cancel'));
  }

  async function addPhone(): Promise<void> {
    await click(query('app-phone-list .add-phone'));
  }

  async function addAddress(): Promise<void> {
    await click(query('.add'));
  }

  /** Clicks the action of the banner that shows `text`, such as Try again or Reload. */
  function bannerButton(text: string): HTMLButtonElement {
    const found = [...root().querySelectorAll<HTMLButtonElement>('app-banner button')].find(
      (b) => b.textContent?.trim() === text,
    );
    if (!found) {
      throw new Error(`No banner has a "${text}" button.`);
    }
    return found;
  }

  async function bannerAction(text: string): Promise<void> {
    await click(
      [...root().querySelectorAll('app-banner button')].find((b) => b.textContent?.trim() === text),
    );
  }

  /** Save anyway, in the duplicate phone banner. */
  async function saveAnyway(): Promise<void> {
    await click(duplicateBanner()!.querySelector('button'));
  }

  async function pressEscape(): Promise<void> {
    query('.dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
  }

  /** Fills Name and Email, the only required fields. */
  async function fillRequired(): Promise<void> {
    await type(input('name'), 'Ana Ruiz');
    await type(input('email'), 'ana@example.com');
  }

  function paste(field: HTMLInputElement, text: string): Event {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    field.dispatchEvent(event);
    return event;
  }

  function radios(block: number): HTMLInputElement[] {
    return [
      ...root().querySelectorAll<HTMLInputElement>(`input[name="customer-address-${block}-label"]`),
    ];
  }

  async function pick(block: number, label: string): Promise<void> {
    await click(radios(block).find((radio) => radio.value === label));
  }

  describe('New', () => {
    beforeEach(() => create());

    it('is a sheet titled "New customer" with the focus on Name and Cancel and Save in the footer, with one phone row and one Home address block, all empty', () => {
      expect(query('app-sheet')).not.toBeNull();
      expect(text('[role="dialog"] h2')).toBe('New customer');
      expect(document.activeElement).toBe(input('name'));
      expect(text('.footer button.secondary')).toBe('Cancel');
      expect(text('.footer button[type="submit"]')).toBe('Save');

      for (const id of 'name email phone-1 address-1 on-site-name on-site-phone notes'.split(' ')) {
        expect(input(id).value).toBe('');
      }
      expect(input('phone-2')).toBeNull();
      expect(input('address-2')).toBeNull();
      expect(radios(1).map((radio) => [radio.value, radio.checked])).toEqual([
        ['Home', true],
        ['Rental', false],
        ['Work', false],
        ['Other', false],
      ]);
      expect(input('address-1-other-label')).toBeNull();
    });

    it('marks Name and Email as required with a * hidden from screen readers, and has the agreed labels, hint, keypads and autofill hints', () => {
      for (const id of ['name', 'email']) {
        const label = query(`label[for="customer-${id}"]`)!;
        expect(label.querySelector('span[aria-hidden="true"]')?.textContent).toBe('*');
        expect(input(id).required).toBe(true);
      }
      for (const id of ['phone-1', 'address-1', 'on-site-name', 'on-site-phone', 'notes']) {
        expect(input(id).required).toBe(false);
      }
      expect(query('label[for="customer-phone-1"]')!.textContent).not.toContain('*');
      expect(root().textContent).not.toContain('optional');

      expect(text('label[for="customer-notes"]')).toBe('Notes');
      expect(text('.contact legend')).toBe('On-site contact');
      expect(text('.contact .hint')).toBe('Fill in if someone else meets you there.');
      expect(input('email').type).toBe('email');
      for (const id of ['phone-1', 'on-site-phone']) {
        expect(input(id).type).toBe('tel');
        expect(input(id).getAttribute('inputmode')).toBe('tel');
      }
      // Other people's details are not filled in from the user's own.
      for (const id of ['name', 'email', 'phone-1', 'address-1', 'on-site-phone']) {
        expect(input(id).getAttribute('autocomplete')).toBe('off');
      }
    });
  });

  describe('Save a new customer', () => {
    beforeEach(() => create());

    it('sends a POST with only Name and Email, empty rows left out, and says Saved.', async () => {
      createCustomer.mockReturnValue(of(bare({ version: 0 })));
      await fillRequired();

      await save();

      expect(createCustomer).toHaveBeenCalledTimes(1);
      expect(createCustomer.mock.calls[0][0]).toEqual({
        name: 'Ana Ruiz',
        email: 'ana@example.com',
        phones: [],
        addresses: [],
      });
      // What goes on the wire: an undefined value is not sent.
      expect(
        Object.keys(JSON.parse(JSON.stringify(createCustomer.mock.calls[0][0]))).sort(),
      ).toEqual(['addresses', 'email', 'name', 'phones']);
      expect(updateCustomer).not.toHaveBeenCalled();
      expect(toast.toast()?.message).toBe(SAVED_MESSAGE);
      expect(SAVED_MESSAGE).toBe('Saved.');
      expect(savedEvents).toHaveLength(1);
      expect(savedEvents[0].id).toBe(ID);
    });

    it('shows no toast when savedToast is off (Choose customer), and still emits saved', async () => {
      fixture.componentRef.setInput('savedToast', false);
      createCustomer.mockReturnValue(of(bare({ version: 0 })));
      await fillRequired();

      await save();

      expect(toast.toast()).toBeNull();
      expect(savedEvents).toHaveLength(1);
    });

    it('a 404 that is not the answer of the API keeps the form open with what was typed, and Try again', async () => {
      createCustomer
        .mockReturnValueOnce(throwError(() => new SwaggerException('x', 404, '', {}, null)))
        .mockReturnValueOnce(of(bare({ version: 0 })));
      await fillRequired();
      await save();
      const tryAgain = [...root().querySelectorAll<HTMLButtonElement>('app-banner button')].find(
        (each) => each.textContent?.trim() === 'Try again',
      );
      expect(tryAgain?.disabled).toBe(false);
      expect(input('name').value).toBe('Ana Ruiz');

      tryAgain!.click();
      await settle();

      expect(savedEvents).toHaveLength(1);
    });

    it('sends everything that was typed, cleaned, with phones as 10 digits', async () => {
      createCustomer.mockReturnValue(of(saved()));
      await type(input('name'), '  Mary   O’Brien ');
      await type(input('email'), ' ana@example.com ');
      await type(input('phone-1'), '(555) 234-5678');
      await addPhone();
      await type(input('phone-2'), '1 737 555 0100');
      await type(input('address-1'), '  12   Oak  St ');
      await pick(1, 'Rental');
      await addAddress();
      await type(input('address-2'), '9 Elm St');
      await pick(2, 'Other');
      await type(input('address-2-other-label'), ' Cabin ');
      await type(input('on-site-name'), 'Mike');
      await type(input('on-site-phone'), '512-555-0147');
      await type(input('notes'), '  Dog is friendly  ');

      await save();

      expect(createCustomer.mock.calls[0][0]).toEqual({
        name: "Mary O'Brien",
        email: 'ana@example.com',
        phones: ['5552345678', '7375550100'],
        addresses: [
          { text: '12 Oak St', label: 'Rental' },
          { text: '9 Elm St', label: 'Other', otherLabel: 'Cabin' },
        ],
        onSiteContactName: 'Mike',
        onSiteContactPhone: '5125550147',
        privateNotes: 'Dog is friendly',
      });
    });

    it('does not send a pasted +1, in Phone or in the On-site phone: the number goes as the 10 digits', async () => {
      createCustomer.mockReturnValue(of(saved()));
      await fillRequired();

      const event = paste(input('phone-1'), '+1 (555) 234-5678');
      await settle();
      expect(event.defaultPrevented).toBe(true);
      expect(input('phone-1').value).toBe('(555) 234-5678');
      paste(input('on-site-phone'), '+15125550147');
      await settle();
      expect(input('on-site-phone').value).toBe('5125550147');
      await save();

      expect(createCustomer.mock.calls[0][0].phones).toEqual(['5552345678']);
      expect(createCustomer.mock.calls[0][0].onSiteContactPhone).toBe('5125550147');
    });

    it('ignores empty phone and address rows, and sends the On-site contact when only one part is filled', async () => {
      createCustomer.mockReturnValue(of(saved()));
      await fillRequired();
      await addPhone();
      await addAddress();
      await type(input('on-site-name'), 'Mike');

      await save();

      expect(root().querySelectorAll('app-field-error')).toHaveLength(0);
      const body = createCustomer.mock.calls[0][0];
      expect(body.phones).toEqual([]);
      expect(body.addresses).toEqual([]);
      expect(body.onSiteContactName).toBe('Mike');
      expect(body.onSiteContactPhone).toBeUndefined();
    });

    it('shows what the server answered, cleaned and with the phones formatted, and sends a second Save as an edit of it, never as a second Customer', async () => {
      createCustomer.mockReturnValue(of(saved({ version: 0 })));
      updateCustomer.mockReturnValue(of(saved({ version: 1 })));
      await type(input('name'), '  Ana   Ruiz ');
      await type(input('email'), ' ana@example.com ');
      await save();

      expect(input('name').value).toBe('Ana Ruiz');
      expect(input('email').value).toBe('ana@example.com');
      expect(input('phone-1').value).toBe('(555) 234-5678');

      await type(input('name'), 'Ana R');
      await save();

      expect(createCustomer).toHaveBeenCalledTimes(1);
      expect(updateCustomer).toHaveBeenCalledTimes(1);
      expect(updateCustomer.mock.calls[0][0]).toBe(ID);
      expect(updateCustomer.mock.calls[0][1].version).toBe(0);
    });
  });

  describe('field rules on Save', () => {
    beforeEach(() => create());

    it('shows the agreed texts under Name, Email and Phone, sends nothing and focuses the first one', async () => {
      await type(input('phone-1'), '123');

      await save();

      expect(errorText('name')).toBe('Add a customer name.');
      expect(errorText('email')).toBe('Enter an email like name@example.com.');
      expect(errorText('phone-1')).toBe('Enter a valid US phone number.');
      expect(createCustomer).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(input('name'));
      expect(input('name').getAttribute('aria-invalid')).toBe('true');
      expect(input('name').getAttribute('aria-describedby')).toBe('customer-name-error');
    });

    it('shows no error before the first Save, then focuses the first error in screen order: Email, a phone, an address, Notes; and the text follows the typing', async () => {
      await type(input('name'), 'Ana');
      await type(input('email'), 'nope');
      await type(input('phone-1'), '123');
      await type(input('address-1'), 'a@b');
      await type(input('notes'), 'a'.repeat(1001));
      expect(root().querySelectorAll('app-field-error')).toHaveLength(0);
      expect(input('email').getAttribute('aria-invalid')).toBeNull();

      await save();
      expect(document.activeElement).toBe(input('email'));

      // The text follows the typing once Save was tapped: it goes when the value is fixed.
      await type(input('email'), 'ana@example.com');
      expect(errorText('email')).toBeUndefined();
      await type(input('email'), 'x');
      expect(errorText('email')).toBe('Enter an email like name@example.com.');
      await type(input('email'), 'ana@example.com');
      await save();
      expect(document.activeElement).toBe(input('phone-1'));

      await type(input('phone-1'), '');
      await save();
      expect(document.activeElement).toBe(input('address-1'));

      await type(input('address-1'), '');
      await save();
      expect(document.activeElement).toBe(input('notes'));
      expect(createCustomer).not.toHaveBeenCalled();
    });

    it('checks every typed field and shows its own text under it: Name, a later phone, an Address, the On-site name and phone', async () => {
      await type(input('name'), 'Smith @ Sons');
      await type(input('email'), 'ana@example.com');
      await addPhone();
      await type(input('phone-2'), '555');
      await type(input('address-1'), 'a@b');
      await type(input('on-site-name'), 'Mike #2');
      await type(input('on-site-phone'), '12');

      await save();

      expect(errorText('name')).toBe(NAME_INVALID);
      expect(errorText('email')).toBeUndefined();
      expect(errorText('phone-1')).toBeUndefined();
      expect(errorText('phone-2')).toBe('Enter a valid US phone number.');
      expect(errorText('address-1')).toContain('Use only letters, numbers');
      expect(errorText('on-site-name')).toBe(NAME_INVALID);
      expect(errorText('on-site-phone')).toBe('Enter a valid US phone number.');
      expect(createCustomer).not.toHaveBeenCalled();

      await type(input('name'), 'a'.repeat(101));
      expect(errorText('name')).toContain('This is too long. Please shorten it.');
    });

    describe('the Other label', () => {
      beforeEach(async () => {
        await fillRequired();
        await type(input('address-1'), '12 Oak St');
        await pick(1, 'Other');
      });

      it('opens a Label field with the focus in it, asks for a label when it is empty, and accepts 20 characters, refuses 21 and lets the 21st be typed', async () => {
        createCustomer.mockReturnValue(of(saved()));
        expect(input('address-1-other-label')).not.toBeNull();
        expect(text('label[for="customer-address-1-other-label"]')).toBe('Label');
        expect(document.activeElement).toBe(input('address-1-other-label'));
        expect(checked(1)).toBe('Other');

        await save();

        expect(errorText('address-1-other-label')).toBe('Add a label.');
        expect(document.activeElement).toBe(input('address-1-other-label'));
        expect(createCustomer).not.toHaveBeenCalled();

        await type(input('address-1-other-label'), 'a'.repeat(21));
        await save();
        expect(input('address-1-other-label').value).toHaveLength(21);
        expect(errorText('address-1-other-label')).toBe('This is too long. Please shorten it.');
        expect(createCustomer).not.toHaveBeenCalled();

        await type(input('address-1-other-label'), 'a'.repeat(20));
        expect(errorText('address-1-other-label')).toBeUndefined();
        await save();
        expect(createCustomer).toHaveBeenCalledTimes(1);
      });

      it('hides the Label field again for another label and does not send it', async () => {
        createCustomer.mockReturnValue(of(saved()));
        await type(input('address-1-other-label'), 'Cabin');
        await pick(1, 'Work');
        expect(input('address-1-other-label')).toBeNull();

        await save();

        expect(createCustomer.mock.calls[0][0].addresses).toEqual([
          { text: '12 Oak St', label: 'Work' },
        ]);
      });

      it('asks for the address when only a label was typed, and does not ask for a label in an empty block', async () => {
        createCustomer.mockReturnValue(of(saved()));
        await type(input('address-1'), '');
        await type(input('address-1-other-label'), 'Cabin');

        await save();

        expect(errorText('address-1')).toBe('Add the address or remove this line.');
        expect(createCustomer).not.toHaveBeenCalled();

        await type(input('address-1-other-label'), '');
        await save();

        expect(errorText('address-1-other-label')).toBeUndefined();
        expect(createCustomer.mock.calls[0][0].addresses).toEqual([]);
      });
    });

    describe('the Notes', () => {
      const counter = () => query('.counter');

      // BUG-064: the lock line under the field, always there and read out with the field.
      it('always shows "Only you see these notes." under the field, which it describes', async () => {
        const line = query('#customer-notes-lock')!;
        expect(line.textContent?.trim()).toBe('Only you see these notes.');
        expect(line.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
        expect(input('notes').compareDocumentPosition(line)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(input('notes').getAttribute('aria-describedby')).toBe('customer-notes-lock');
        expect(
          getComputedStyle(line.parentElement!).getPropertyValue('margin-block-start'),
          'the gap under the field',
        ).toBe('var(--spacing-2)');
      });

      it('shows no counter below 900 characters (counted trimmed), then the counter from 900', async () => {
        await type(input('notes'), 'a'.repeat(899));
        expect(counter()).toBeNull();

        // Spaces that bring the raw length to 900 do not count.
        await type(input('notes'), `${'a'.repeat(899)} `);
        expect(counter()).toBeNull();

        await type(input('notes'), 'a'.repeat(900));
        expect(counter()?.textContent?.trim()).toBe('900 / 1,000');
        // On the line of the lock line, after it.
        expect(counter()?.previousElementSibling?.id).toBe('customer-notes-lock');
        // At its right end, and on the next line when there is no room (jsdom draws nothing: the declared styles).
        const row = getComputedStyle(counter()!.parentElement!);
        expect(row.display).toBe('flex');
        expect(row.flexWrap).toBe('wrap');
        expect(getComputedStyle(counter()!).getPropertyValue('margin-inline-start')).toBe('auto');
        // With no error, the field is described by the lock line and the counter.
        expect(input('notes').getAttribute('aria-describedby')).toBe(
          'customer-notes-lock customer-notes-counter',
        );
      });

      it('lets 1,001 be typed and refuses it with the text and the counter in the error colour, but accepts 1,000, also with a trailing space: the counter uses the trimmed length', async () => {
        createCustomer.mockReturnValue(of(saved()));
        await fillRequired();
        await type(input('notes'), 'a'.repeat(1001));
        expect(input('notes').value).toHaveLength(1001);

        await save();

        expect(errorText('notes')).toBe('This is too long. Please shorten it.');
        expect(counter()?.textContent?.trim()).toBe('1,001 / 1,000');
        expect(counter()?.classList).toContain('over');
        expect(input('notes').getAttribute('aria-describedby')).toBe(
          'customer-notes-lock customer-notes-counter customer-notes-error',
        );
        // The error goes below the line, not in it.
        expect(counter()?.parentElement?.nextElementSibling?.localName).toBe('app-field-error');
        expect(createCustomer).not.toHaveBeenCalled();

        for (const value of ['a'.repeat(1000), `${'a'.repeat(1000)} `]) {
          await type(input('notes'), value);
          expect(counter()?.textContent?.trim()).toBe('1,000 / 1,000');
          expect(counter()?.classList).not.toContain('over');
        }

        await save();

        expect(errorText('notes')).toBeUndefined();
        expect(createCustomer).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('phones and addresses', () => {
    beforeEach(() => create());

    it('adds phones up to 3, with Remove on the extra rows and Add phone gone at 3, and removing a row keeps the others in order', async () => {
      await addPhone();
      await addPhone();

      expect(input('phone-3')).not.toBeNull();
      expect(query('app-phone-list .add-phone')).toBeNull();
      expect(text('label[for="customer-phone-2"]')).toBe('Second phone');
      expect(text('label[for="customer-phone-3"]')).toBe('Third phone');
      expect(root().querySelectorAll('app-phone-list .row button')).toHaveLength(2);

      await type(input('phone-1'), '5552345678');
      await type(input('phone-2'), '7375550100');
      await type(input('phone-3'), '2125550111');
      await click(query('button[aria-label="Remove second phone"]'));

      expect(input('phone-3')).toBeNull();
      expect(input('phone-1').value).toBe('5552345678');
      expect(input('phone-2').value).toBe('2125550111');
    });

    it('adds addresses up to 3 with Home picked, each block its own radio group, and removing a block drops its label and sends the focus to Add address', async () => {
      await addAddress();
      expect(document.activeElement).toBe(input('address-2'));
      await addAddress();

      expect(input('address-3')).not.toBeNull();
      expect(query('.add')).toBeNull();
      expect(text('label[for="customer-address-1"]')).toBe('Address');
      expect(text('label[for="customer-address-2"]')).toBe('Address 2');
      expect(checked(2)).toBe('Home');
      expect(
        [...root().querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Remove'),
      ).toHaveLength(2);

      // One radio group per block, so the arrow keys move the choice inside it.
      expect(root().querySelectorAll('fieldset.pills')).toHaveLength(3);
      expect(radios(1).every((radio) => radio.type === 'radio')).toBe(true);
      expect(text('fieldset.pills legend')).toBe('Address label');
      expect(root().querySelectorAll('fieldset.pills legend')[1].textContent?.trim()).toBe(
        'Label of address 2',
      );
      await type(input('address-2'), '9 Elm St');
      await type(input('address-3'), '3 Pine St');
      await pick(2, 'Work');
      expect([checked(1), checked(2), checked(3)]).toEqual(['Home', 'Work', 'Home']);

      await click(query('button[aria-label="Remove address 2"]'));

      expect(input('address-3')).toBeNull();
      expect(input('address-2').value).toBe('3 Pine St');
      expect(checked(2)).toBe('Home');
      expect(document.activeElement).toBe(button('Add address'));
    });
  });

  describe('Edit', () => {
    beforeEach(() => create(saved()));

    it('is a sheet titled "Edit customer", filled in, with the phones formatted; the nulls the API sends for empty fields are empty; a new customer input rebuilds it', async () => {
      expect(text('[role="dialog"] h2')).toBe('Edit customer');
      expect(input('name').value).toBe('Ana Ruiz');
      expect(input('email').value).toBe('ana@example.com');
      expect(input('phone-1').value).toBe('(555) 234-5678');
      expect(input('phone-2').value).toBe('(737) 555-0100');
      expect(input('address-1').value).toBe('12 Oak St');
      expect(input('address-2').value).toBe('Back house');
      expect(checked(1)).toBe('Home');
      expect(checked(2)).toBe('Other');
      expect(input('address-2-other-label').value).toBe('Cabin');
      expect(input('on-site-name').value).toBe('Mike');
      expect(input('on-site-phone').value).toBe('(512) 555-0147');
      expect(input('notes').value).toBe('Dog is friendly');

      fixture.destroy();
      create(bare());

      for (const id of ['phone-1', 'address-1', 'on-site-name', 'notes']) {
        expect(input(id).value).toBe('');
      }
      expect(checked(1)).toBe('Home');

      // A refreshed card: a new customer input rebuilds the form.
      fixture.componentRef.setInput('customer', saved({ name: 'Ana Ruiz-Lee', version: 9 }));
      await settle();
      expect(input('name').value).toBe('Ana Ruiz-Lee');
    });

    it('sends a PUT with the version, toasts, hands the answer over, sends the new version with the next Save, and leaves out what was cleared', async () => {
      updateCustomer.mockReturnValueOnce(of(saved({ name: 'Ana R', version: 5 })));
      updateCustomer.mockReturnValueOnce(of(saved({ version: 6 })));
      updateCustomer.mockReturnValueOnce(of(saved({ version: 7 })));
      await type(input('name'), 'Ana R');

      await save();

      expect(createCustomer).not.toHaveBeenCalled();
      expect(updateCustomer).toHaveBeenCalledTimes(1);
      const [id, body] = updateCustomer.mock.calls[0];
      expect(id).toBe(ID);
      expect(body).toEqual({
        name: 'Ana R',
        email: 'ana@example.com',
        phones: ['5552345678', '7375550100'],
        addresses: [
          { text: '12 Oak St', label: 'Home' },
          { text: 'Back house', label: 'Other', otherLabel: 'Cabin' },
        ],
        onSiteContactName: 'Mike',
        onSiteContactPhone: '5125550147',
        privateNotes: 'Dog is friendly',
        version: 4,
      });
      expect(toast.toast()?.message).toBe('Saved.');
      expect(savedEvents.map((customer) => customer.version)).toEqual([5]);

      await type(input('name'), 'Ana Ru');
      await save();

      expect(updateCustomer.mock.calls.map((call) => call[1].version)).toEqual([4, 5]);

      // A removed phone, an emptied note and an emptied On-site contact are left out.
      await type(input('notes'), '');
      await type(input('on-site-name'), '');
      await type(input('on-site-phone'), '');
      await click(query('button[aria-label="Remove second phone"]'));
      await save();

      const cleared = updateCustomer.mock.calls[2][1];
      expect(cleared.phones).toEqual(['5552345678']);
      expect(cleared.privateNotes).toBeUndefined();
      expect(cleared.onSiteContactName).toBeUndefined();
      expect(cleared.onSiteContactPhone).toBeUndefined();
    });

    it('takes Home for a label modelOf does not know', () => {
      const model = modelOf(
        saved({
          addresses: [
            { text: 'x', label: 'Cottage' as CustomerAddressLabel, otherLabel: undefined },
          ],
        }),
      );

      expect(model.addresses[0].label).toBe('Home');
    });
  });

  describe('a failed save', () => {
    describe('network or 5xx', () => {
      beforeEach(async () => {
        create();
        await fillRequired();
        await type(input('phone-1'), '5552345678');
        await type(input('notes'), 'private note');
      });

      it('shows the danger banner with Try again, keeps what was typed and focuses the banner, also for a 500 and a proxy error without a body; Try again saves once more and clears the banner', async () => {
        createCustomer.mockReturnValueOnce(NETWORK());

        await save();

        const failure = banner()!;
        expect(failure.classList).toContain('banner-danger');
        expect(failure.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
        expect(failure.textContent).toContain('Try again');
        expect(document.activeElement).toBe(failure);
        expect(input('name').value).toBe('Ana Ruiz');
        expect(input('phone-1').value).toBe('5552345678');
        expect(input('notes').value).toBe('private note');
        expect(toast.toast()).toBeNull();
        expect(savedEvents).toHaveLength(0);
        expect(button('Save')!.disabled).toBe(false);

        for (const error of [
          problem(500, 'server.unexpected'),
          new SwaggerException('Bad Gateway', 502, '', {}, null),
        ]) {
          createCustomer.mockReturnValueOnce(throwError(() => error));
          await save();
          expect(banner()!.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
        }

        // Try again saves once more and clears the banner.
        createCustomer.mockReturnValueOnce(of(saved()));
        await bannerAction('Try again');

        expect(createCustomer).toHaveBeenCalledTimes(4);
        expect(createCustomer.mock.calls[3][0]).toEqual(createCustomer.mock.calls[0][0]);
        expect(banner()).toBeNull();
        expect(savedEvents).toHaveLength(1);
      });
    });

    describe('409 resource.changed_elsewhere', () => {
      beforeEach(async () => {
        create(saved());
        updateCustomer.mockReturnValue(
          throwError(() => problem(409, 'resource.changed_elsewhere')),
        );
        await type(input('name'), 'Typed Name');
        await save();
      });

      it('shows the warning banner with Reload; Reload reads again, rebuilds the form only when the answer arrives, and the next Save carries the new version', async () => {
        const warning = banner()!;
        expect(warning.classList).toContain('banner-warning');
        expect(warning.textContent).toContain(
          'This was changed on another device. Reload to see the latest.',
        );
        expect(warning.textContent).toContain('Reload');
        expect(input('name').value).toBe('Typed Name');
        expect(document.activeElement).toBe(warning);

        const answer = new Subject<CustomerResponse>();
        getCustomer.mockReturnValue(answer);

        await bannerAction('Reload');

        expect(getCustomer).toHaveBeenCalledWith(ID);
        expect(input('name').value).toBe('Typed Name');
        expect(banner()).not.toBeNull();

        answer.next(saved({ name: 'Changed Elsewhere', version: 7 }));
        answer.complete();
        await flush();

        expect(input('name').value).toBe('Changed Elsewhere');
        expect(banner()).toBeNull();
        expect(root().querySelectorAll('app-field-error')).toHaveLength(0);

        updateCustomer.mockReturnValue(of(saved({ version: 8 })));
        await type(input('name'), 'Mine');
        await save();

        expect(updateCustomer.mock.calls.at(-1)![1].version).toBe(7);
      });

      it('keeps what was typed when the read fails, and offers Try again, which reads again', async () => {
        getCustomer.mockReturnValueOnce(NETWORK());
        await bannerAction('Reload');

        expect(input('name').value).toBe('Typed Name');
        expect(banner()!.textContent).toContain("Couldn't load. Check your signal and try again.");
        expect(banner()!.classList).toContain('banner-danger');
        expect(banner()!.textContent).toContain('Try again');
        expect(banner()!.textContent).not.toContain('Reload');

        getCustomer.mockReturnValueOnce(of(saved({ name: 'Back Again', version: 8 })));
        await bannerAction('Try again');

        expect(getCustomer).toHaveBeenCalledTimes(2);
        expect(input('name').value).toBe('Back Again');
        expect(banner()).toBeNull();
      });

      it('while "Discard changes?" shows after a failed save, the banner and its Try again are inert behind the dialog', async () => {
        updateCustomer.mockReset();
        updateCustomer.mockReturnValueOnce(NETWORK());
        await save();
        await cancel();
        expect(discardDialog(root())).not.toBeNull();

        expect(bannerButton('Try again').closest('[inert]')).not.toBeNull();
        expect(closedEvents).toBe(0);
      });

      it('while "Discard changes?" shows after a 409, the banner and its Reload are inert behind the dialog', async () => {
        await cancel();
        expect(discardDialog(root())).not.toBeNull();

        expect(bannerButton('Reload').closest('[inert]')).not.toBeNull();
        expect(closedEvents).toBe(0);
      });

      it('tells the card the customer is gone when the read gives a 404, and shows nothing itself', async () => {
        getCustomer.mockReturnValue(throwError(() => problem(404, 'resource.not_found')));

        await bannerAction('Reload');

        expect(goneEvents).toBe(1);
        expect(root().textContent).not.toContain('This customer no longer exists.');
      });
    });

    it('a 404 tells the card the customer is gone, shows nothing itself and stays locked', async () => {
      create(saved());
      await type(input('name'), 'Typed Name');
      updateCustomer.mockReturnValueOnce(throwError(() => problem(404, 'resource.not_found')));

      await save();

      expect(goneEvents).toBe(1);
      expect(banner()).toBeNull();
      expect(savedEvents).toHaveLength(0);
      expect(closedEvents).toBe(0);
      expect(button('Save')!.disabled).toBe(true);
    });

    it('429 and a 400 without field errors show the text of the code as a banner, and keep what was typed', async () => {
      create(saved());
      await type(input('name'), 'Typed Name');

      for (const [status, code, message] of [
        [429, 'rate_limit.exceeded', 'Too many attempts. Please wait a few minutes and try again.'],
        [400, 'validation.failed', 'Some fields are not filled in correctly.'],
      ] as const) {
        updateCustomer.mockReturnValueOnce(throwError(() => problem(status, code)));
        await save();
        expect(banner()!.classList).toContain('banner-danger');
        expect(banner()!.textContent).toContain(message);
        expect(input('name').value).toBe('Typed Name');
      }
    });

    describe('400 with field errors', () => {
      beforeEach(async () => {
        create();
        await fillRequired();
      });

      it('puts the text under the field and focuses it, and drops a server text when the field is edited', async () => {
        createCustomer.mockReturnValue(
          throwError(() =>
            fieldProblem([
              { field: 'name', code: 'customer.name_invalid' },
              { field: 'email', code: 'customer.email_invalid' },
            ]),
          ),
        );

        await save();

        expect(errorText('name')).toBe(NAME_INVALID);
        expect(errorText('email')).toBe('Enter an email like name@example.com.');
        expect(document.activeElement).toBe(input('name'));
        expect(banner()).toBeNull();

        await type(input('name'), 'Ana Ruiz-Lee');

        expect(errorText('name')).toBeUndefined();
      });

      it('maps phones[i] and addresses[i] to the rows that were sent (empty ones are not sent), and puts On-site and Notes texts under their fields', async () => {
        await addPhone();
        await addAddress();
        // Row 1 and block 1 are empty and not sent, so the server's index 0 is row 2.
        await type(input('phone-2'), '5552345678');
        await type(input('address-2'), '9 Elm St');
        await pick(2, 'Other');
        await type(input('address-2-other-label'), 'Cabin');
        createCustomer.mockReturnValue(
          throwError(() =>
            fieldProblem([
              { field: 'phones[0]', code: 'customer.phone_invalid' },
              { field: 'addresses[0].text', code: 'customer.address_invalid' },
              { field: 'addresses[0].otherLabel', code: 'customer.other_label_required' },
              { field: 'onSiteContactPhone', code: 'customer.phone_invalid' },
              { field: 'privateNotes', code: 'customer.notes_too_long' },
            ]),
          ),
        );

        await save();

        expect(createCustomer.mock.calls[0][0].phones).toEqual(['5552345678']);
        expect(errorText('phone-1')).toBeUndefined();
        expect(errorText('phone-2')).toBe('Enter a valid US phone number.');
        expect(errorText('address-1')).toBeUndefined();
        expect(errorText('address-2')).toContain('Use only letters, numbers');
        expect(errorText('address-2-other-label')).toBe('Add a label.');
        expect(errorText('on-site-phone')).toBe('Enter a valid US phone number.');
        expect(errorText('notes')).toBe('This is too long. Please shorten it.');
        expect(document.activeElement).toBe(input('phone-2'));
      });
    });
  });

  describe('a duplicate phone', () => {
    const duplicate = (name = 'Ana Ruiz') =>
      throwError(() =>
        problem(409, 'customer.duplicate_phone', { duplicate: { id: 'other-id', name } }),
      );

    async function startNew(): Promise<void> {
      create();
      await type(input('name'), 'Bo Chen');
      await type(input('email'), 'bo@example.com');
      await type(input('phone-1'), '(555) 234-5678');
    }

    it('shows the amber banner under Phone with the name, Open existing customer and Save anyway, and does not send the flag on the first save', async () => {
      await startNew();
      createCustomer.mockReturnValue(duplicate());

      await save();

      const warning = duplicateBanner()!;
      expect(warning.classList).toContain('banner-warning');
      expect(warning.querySelector('.text')?.textContent?.trim()).toBe(
        'Ana Ruiz already has this phone number.',
      );
      const open = warning.querySelector('a')!;
      expect(open.textContent?.trim()).toBe('Open existing customer');
      expect(open.getAttribute('href')).toBe('/customers/other-id');
      expect(warning.querySelector('button')?.textContent?.trim()).toBe('Save anyway');
      expect(root().querySelector('app-phone-list')!.nextElementSibling).toBe(warning);
      expect(banner()).toBeNull();
      expect(document.activeElement).toBe(warning);
      expect(toast.toast()).toBeNull();
      expect(savedEvents).toHaveLength(0);
      expect(createCustomer.mock.calls[0][0].saveAnyway).toBeUndefined();
    });

    it('with chooseDuplicate shows Choose {name} in place of the link, which hands the existing Customer over and sends nothing', async () => {
      await startNew();
      fixture.componentRef.setInput('chooseDuplicate', true);
      const chosen: { id: string; name: string }[] = [];
      fixture.componentInstance.duplicateChosen.subscribe((value) => chosen.push(value));
      createCustomer.mockReturnValue(duplicate());
      await save();

      const warning = duplicateBanner()!;
      expect(warning.querySelector('a')).toBeNull();
      expect([...warning.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
        'Choose Ana Ruiz',
        'Save anyway',
      ]);

      button('Choose Ana Ruiz')!.click();
      await flush();

      expect(chosen).toEqual([{ id: 'other-id', name: 'Ana Ruiz' }]);
      expect(createCustomer).toHaveBeenCalledTimes(1);
      expect(savedEvents).toHaveLength(0);
      expect(toast.toast()).toBeNull();
    });

    it('with chooseDuplicate hands nothing over while Save anyway is on its way', async () => {
      await startNew();
      fixture.componentRef.setInput('chooseDuplicate', true);
      const chosen: { id: string; name: string }[] = [];
      fixture.componentInstance.duplicateChosen.subscribe((value) => chosen.push(value));
      const pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(pending);
      await save();
      // With chooseDuplicate the first banner button is Choose Ana Ruiz, so Save anyway is found by its words.
      button('Save anyway')!.click();
      await flush();

      button('Choose Ana Ruiz')!.click();
      pending.next(saved({ name: 'Bo Chen' }));
      pending.complete();
      await flush();

      expect(chosen).toEqual([]);
      expect(savedEvents).toHaveLength(1);
    });

    it('Save anyway shows busy while on its way, repeats the save with saveAnyway: true, and saves', async () => {
      await startNew();
      const pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(pending);
      await save();

      await saveAnyway();

      const anyway = duplicateBanner()!.querySelector('button')!;
      expect(anyway.disabled).toBe(true);
      expect(anyway.getAttribute('aria-busy')).toBe('true');
      pending.next(saved({ name: 'Bo Chen' }));
      pending.complete();
      await flush();

      expect(createCustomer).toHaveBeenCalledTimes(2);
      expect(createCustomer.mock.calls[1][0]).toEqual({
        ...createCustomer.mock.calls[0][0],
        saveAnyway: true,
      });
      expect(duplicateBanner()).toBeNull();
      expect(toast.toast()?.message).toBe('Saved.');
      expect(savedEvents).toHaveLength(1);
    });

    it('works the same on Edit: a PUT with the version and the flag', async () => {
      create(saved());
      await type(input('phone-1'), '(555) 999-0000');
      updateCustomer.mockReturnValueOnce(duplicate('Cy Diaz'));
      updateCustomer.mockReturnValueOnce(of(saved({ version: 5 })));
      await save();
      expect(duplicateBanner()!.querySelector('.text')?.textContent?.trim()).toBe(
        'Cy Diaz already has this phone number.',
      );

      await saveAnyway();

      expect(updateCustomer.mock.calls[1][1]).toMatchObject({ saveAnyway: true, version: 4 });
      expect(savedEvents).toHaveLength(1);
    });

    it('keeps the banner for an empty row, another field or the same number in another format, clears it for a new number, and the next save carries no flag', async () => {
      await startNew();
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(of(saved()));
      await save();
      expect(duplicateBanner()).not.toBeNull();

      await addPhone();
      expect(duplicateBanner()).not.toBeNull();

      await type(input('name'), 'Bo Chen Jr.');
      expect(duplicateBanner()).not.toBeNull();

      await type(input('phone-1'), '555.234.5678');
      expect(duplicateBanner()).not.toBeNull();

      await type(input('phone-2'), '7375550100');
      expect(duplicateBanner()).toBeNull();

      await save();
      expect(createCustomer.mock.calls[1][0].saveAnyway).toBeUndefined();
      expect(savedEvents).toHaveLength(1);
    });

    it('does not bring the banner or the flag back when the old number is typed again (X, Y, X)', async () => {
      await startNew();
      createCustomer.mockReturnValue(duplicate());
      await save();
      await saveAnyway();
      expect(createCustomer.mock.calls[1][0].saveAnyway).toBe(true);

      await type(input('phone-1'), '(555) 777-8888');
      expect(duplicateBanner()).toBeNull();
      await type(input('phone-1'), '(555) 234-5678');

      expect(duplicateBanner()).toBeNull();
      await save();
      expect(createCustomer).toHaveBeenCalledTimes(3);
      expect(createCustomer.mock.calls[2][0].saveAnyway).toBeUndefined();
      // The server warned again: a new Save was needed.
      expect(duplicateBanner()).not.toBeNull();
    });

    it('keeps the flag for a Try again after Save anyway failed, until a phone changes', async () => {
      await startNew();
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(NETWORK());
      createCustomer.mockReturnValueOnce(of(saved()));
      await save();
      await saveAnyway();
      expect(banner()!.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);

      await save();

      expect(createCustomer.mock.calls.map((call) => call[0].saveAnyway)).toEqual([
        undefined,
        true,
        true,
      ]);
    });

    it('checks the form again before Save anyway sends: an invalid field stops it', async () => {
      await startNew();
      createCustomer.mockReturnValue(duplicate());
      await save();
      await type(input('email'), 'nope');

      await saveAnyway();

      expect(createCustomer).toHaveBeenCalledTimes(1);
      expect(errorText('email')).toBeDefined();
    });

    it('is a plain danger banner, never an empty warning, when the answer has no customer', async () => {
      await startNew();
      createCustomer.mockReturnValue(throwError(() => problem(409, 'customer.duplicate_phone')));

      await save();

      expect(duplicateBanner()).toBeNull();
      expect(banner()!.classList).toContain('banner-danger');
    });
  });

  describe('while saving', () => {
    it('shows a spinner on Save, disables it and makes the fields read-only, sends nothing for a second Save, does not close, and is free again after the answer', async () => {
      create();
      await fillRequired();
      const pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValue(pending);
      await save();
      const submit = button('Save')!;

      expect(submit.disabled).toBe(true);
      expect(submit.getAttribute('aria-busy')).toBe('true');
      expect(submit.querySelector('app-spinner')).not.toBeNull();
      expect(input('name').readOnly).toBe(true);
      expect(input('email').readOnly).toBe(true);
      expect(input('notes').readOnly).toBe(true);
      expect(button('Cancel')!.disabled).toBe(true);
      expect(button('Add phone')!.disabled).toBe(true);
      expect(button('Add address')!.disabled).toBe(true);
      expect(radios(1).every((radio) => radio.disabled)).toBe(true);
      expect(query('[role="status"]')?.textContent).toContain('Saving the customer');

      // A second Save, Enter or retry sends nothing.
      query<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
      expect(createCustomer).toHaveBeenCalledTimes(1);

      // Esc, ✕ and the scrim do not close it.
      await pressEscape();
      await click(query('.close'));
      await click(query('.scrim'));
      expect(closedEvents).toBe(0);
      expect(discardDialog(root())).toBeNull();

      pending.next(saved());
      pending.complete();
      await flush();

      expect(button('Save')!.disabled).toBe(false);
      expect(input('name').readOnly).toBe(false);
    });
  });

  describe('Cancel and the Discard prompt', () => {
    it('closes at once on Cancel, Esc, ✕ and the scrim when nothing changed, also after blank rows were added', async () => {
      create();
      await addPhone();
      await addAddress();

      await cancel();
      expect(closedEvents).toBe(1);

      await pressEscape();
      expect(closedEvents).toBe(2);

      await click(query('.close'));
      expect(closedEvents).toBe(3);

      await click(query('.scrim'));
      expect(closedEvents).toBe(4);
      expect(discardDialog(root())).toBeNull();
    });

    describe('with changes', () => {
      beforeEach(async () => {
        create();
        await type(input('name'), 'Ana');
      });

      it('asks "Discard changes?" in a confirm dialog with Keep editing and Discard, on Cancel, and Discard closes', async () => {
        await cancel();

        expect(closedEvents).toBe(0);
        const shown = discardDialog(root())!;
        expect(shown).not.toBeNull();
        expect(shown.querySelector('p')?.textContent?.trim()).toBe('Your changes will be lost.');
        expect(shown.closest('app-sheet')).not.toBeNull();
        expect([...shown.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
          'Keep editing',
          'Discard',
        ]);
        expect(button('Discard')?.classList.contains('danger')).toBe(true);
        // Cancel and Save stay in the footer, behind the dialog.
        expect(button('Cancel')?.closest('[role="alertdialog"]')).toBeNull();
        expect(button('Save')).toBeDefined();
        expect(document.activeElement).toBe(button('Keep editing'));

        await click(button('Discard'));

        expect(closedEvents).toBe(1);
        expect(createCustomer).not.toHaveBeenCalled();
      });

      it('ignores the scrim, asks on Esc and ✕, and Esc while the dialog shows keeps editing', async () => {
        await click(query('.scrim'));
        expect(closedEvents).toBe(0);
        expect(discardDialog(root())).toBeNull();

        await pressEscape();
        expect(discardDialog(root())).not.toBeNull();
        expect(closedEvents).toBe(0);

        // The second Esc starts where the focus is, on Keep editing, so the dialog takes it.
        button('Keep editing')!.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(discardDialog(root())).toBeNull();
        expect(closedEvents).toBe(0);

        await click(query('.close'));
        expect(discardDialog(root())).not.toBeNull();
        expect(closedEvents).toBe(0);
      });

      it('Keep editing closes the dialog, keeps what was typed and focuses Cancel (which the tap did not focus); and asks no more when the typing is undone', async () => {
        await cancel();

        await click(button('Keep editing'));

        expect(discardDialog(root())).toBeNull();
        expect(button('Cancel')).toBeDefined();
        expect(button('Save')).toBeDefined();
        expect(input('name').value).toBe('Ana');
        expect(document.activeElement).toBe(button('Cancel'));
        expect(closedEvents).toBe(0);

        await type(input('name'), '');
        await cancel();

        expect(closedEvents).toBe(1);
      });

      it('Keep editing after Esc in a field gives the focus back to that field', async () => {
        input('name').focus();

        await pressEscape();
        expect(document.activeElement).toBe(button('Keep editing'));

        await click(button('Keep editing'));

        expect(discardDialog(root())).toBeNull();
        expect(document.activeElement).toBe(input('name'));
        expect(closedEvents).toBe(0);
      });
    });

    it('asks when a number or an address was typed in an added row, or a label changed', async () => {
      create();
      await addPhone();
      await type(input('phone-2'), '5552345678');

      await cancel();
      expect(discardDialog(root())).not.toBeNull();
      await click(button('Keep editing'));

      await type(input('phone-2'), '');
      await addAddress();
      await type(input('address-2'), '9 Elm St');
      await cancel();
      expect(discardDialog(root())).not.toBeNull();

      fixture.destroy();
      create(saved());
      await pick(1, 'Work');

      await cancel();

      expect(discardDialog(root())).not.toBeNull();
    });

    it('is not "changed" after a successful save', async () => {
      create();
      createCustomer.mockReturnValue(of(saved()));
      await fillRequired();
      await save();

      await cancel();

      expect(closedEvents).toBe(1);
    });
  });

  describe('Archive customer', () => {
    const ARCHIVED = saved({ version: 5, archivedAt: '2026-11-18T10:00:00Z' });

    function archiveButton(): HTMLButtonElement | null {
      return query<HTMLButtonElement>('.archive-button');
    }

    function dialog(): HTMLElement | null {
      return query('[role="alertdialog"]');
    }

    function dialogButton(text: string): HTMLButtonElement {
      return [...dialog()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
    }

    async function askArchive(): Promise<void> {
      archiveButton()!.focus();
      await click(archiveButton());
    }

    it('is not in the New customer sheet', () => {
      create();

      expect(archiveButton()).toBeNull();
    });

    it('while "Discard changes?" shows, Archive customer is inert behind it', async () => {
      create(saved());
      await type(input('name'), 'Typed Name');
      await cancel();
      expect(discardDialog(root())).not.toBeNull();

      expect(archiveButton()!.closest('[inert]')).not.toBeNull();
      expect(archiveCustomer).not.toHaveBeenCalled();
    });

    it('is a secondary button with the archive icon at the end of the Edit sheet body, under a line, not in the footer', () => {
      create(saved());

      const archive = archiveButton()!;
      expect(archive.textContent?.trim()).toBe('Archive customer');
      expect(archive.querySelector('app-icon')).not.toBeNull();
      expect(archive.closest('.body')).not.toBeNull();
      expect(archive.closest('.footer')).toBeNull();
      expect(archive.closest('app-customer-actions')).not.toBeNull();
      expect(query('#customer-notes')!.compareDocumentPosition(archive)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(dialog()).toBeNull();
    });

    it('asks first, naming the saved Customer, with the focus on Keep it; Keep it, Esc and the scrim close the dialog, keep what was typed and give the focus back', async () => {
      create(saved());
      await type(input('name'), 'Typed Name');

      await askArchive();

      expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe('Archive Ana Ruiz?');
      // Name was changed, so the sentence also says the change will be lost.
      expect(dialog()!.querySelector('p')?.textContent?.trim()).toBe(
        "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers. Changes you haven't saved will be lost.",
      );
      expect([...dialog()!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
        'Archive customer',
        'Keep it',
      ]);
      expect(document.activeElement).toBe(dialogButton('Keep it'));
      expect(dialog()!.closest('app-sheet')).not.toBeNull();

      await click(dialogButton('Keep it'));
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(archiveButton());
      expect(input('name').value).toBe('Typed Name');

      // Esc closes the dialog only: the sheet does not ask "Discard changes?" and stays open.
      await askArchive();
      dialogButton('Keep it').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await settle();
      expect(dialog()).toBeNull();
      expect(discardDialog(root())).toBeNull();
      expect(closedEvents).toBe(0);

      await askArchive();
      await click(query('app-confirm-dialog .scrim'));
      expect(dialog()).toBeNull();
      expect(input('name').value).toBe('Typed Name');
      expect(archiveCustomer).not.toHaveBeenCalled();
    });

    it('sends the archive with a spinner and the fields read-only, sends one request only, and hands the answer over without a toast', async () => {
      create(saved());
      const answer = new Subject<CustomerResponse>();
      archiveCustomer.mockReturnValue(answer);
      await askArchive();
      expect(dialog()!.querySelector('p')?.textContent?.trim()).toBe(
        "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers.",
      );

      await click(dialogButton('Archive customer'));

      expect(archiveCustomer).toHaveBeenCalledExactlyOnceWith(ID);
      expect(dialogButton('Archive customer').querySelector('app-spinner')).not.toBeNull();
      expect(dialogButton('Archive customer').getAttribute('aria-busy')).toBe('true');
      expect(input('name').readOnly).toBe(true);
      expect(button('Save')!.disabled).toBe(true);
      expect(button('Save')!.querySelector('app-spinner')).toBeNull();
      expect(archiveButton()!.disabled).toBe(true);
      expect(text('p.visually-hidden[role="status"]')).toBe('Archiving the customer…');

      await click(dialogButton('Archive customer'));
      expect(archiveCustomer).toHaveBeenCalledTimes(1);

      answer.next(ARCHIVED);
      answer.complete();
      await flush();

      expect(archivedEvents).toEqual([ARCHIVED]);
      expect(savedEvents).toHaveLength(0);
      expect(closedEvents).toBe(0);
      expect(toast.toast()).toBeNull();
      // The sheet stays locked until the host takes it away.
      expect(input('name').readOnly).toBe(true);
      expect(button('Save')!.disabled).toBe(true);
    });

    it('on no connection or a 5xx closes the dialog, keeps what was typed and shows the danger banner; Try again archives again with no second question', async () => {
      create(saved());
      await type(input('notes'), 'typed note');
      archiveCustomer
        .mockReturnValueOnce(NETWORK())
        .mockReturnValueOnce(throwError(() => problem(500, 'server.unexpected')))
        .mockReturnValueOnce(of(ARCHIVED));
      await askArchive();

      await click(dialogButton('Archive customer'));

      expect(dialog()).toBeNull();
      const failure = banner()!;
      expect(failure.classList).toContain('banner-danger');
      expect(failure.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(failure.textContent).toContain('Try again');
      expect(document.activeElement).toBe(failure);
      expect(input('notes').value).toBe('typed note');
      expect(query('app-sheet')).not.toBeNull();
      expect(archivedEvents).toHaveLength(0);

      await bannerAction('Try again');
      expect(banner()!.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(dialog()).toBeNull();

      await bannerAction('Try again');
      expect(archiveCustomer).toHaveBeenCalledTimes(3);
      expect(updateCustomer).not.toHaveBeenCalled();
      expect(archivedEvents).toEqual([ARCHIVED]);
    });

    it('on a lost race shows the warning with Reload, which reads the Customer again', async () => {
      create(saved());
      archiveCustomer.mockReturnValue(throwError(() => problem(409, 'resource.changed_elsewhere')));
      getCustomer.mockReturnValue(of(saved({ version: 6 })));
      await askArchive();

      await click(dialogButton('Archive customer'));

      expect(banner()!.classList).toContain('banner-warning');
      expect(banner()!.textContent).toContain(
        'This was changed on another device. Reload to see the latest.',
      );
      await bannerAction('Reload');
      expect(getCustomer).toHaveBeenCalledWith(ID);
      expect(banner()).toBeNull();
    });

    it('on a 404 tells the card the customer is gone, and shows nothing itself', async () => {
      create(saved());
      archiveCustomer.mockReturnValue(throwError(() => problem(404, 'resource.not_found')));
      await askArchive();

      await click(dialogButton('Archive customer'));

      expect(goneEvents).toBe(1);
      expect(banner()).toBeNull();
      expect(archivedEvents).toHaveLength(0);
    });

    it('gives the focus back to Archive customer after Keep it, also when the tap did not focus the button', async () => {
      create(saved());
      (document.activeElement as HTMLElement | null)?.blur();

      await click(archiveButton());
      expect(document.activeElement).toBe(dialogButton('Keep it'));
      await click(dialogButton('Keep it'));

      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(archiveButton());
    });

    it('on a 429 shows the text of the code with Try again, which archives again and does not save', async () => {
      create(saved());
      archiveCustomer
        .mockReturnValueOnce(throwError(() => problem(429, 'rate_limit.exceeded')))
        .mockReturnValueOnce(of(ARCHIVED));
      await askArchive();

      await click(dialogButton('Archive customer'));

      expect(dialog()).toBeNull();
      expect(banner()!.classList).toContain('banner-danger');
      expect(banner()!.textContent).toContain(
        'Too many attempts. Please wait a few minutes and try again.',
      );
      await bannerAction('Try again');
      expect(archiveCustomer).toHaveBeenCalledTimes(2);
      expect(updateCustomer).not.toHaveBeenCalled();
      expect(archivedEvents).toEqual([ARCHIVED]);
    });

    it('cannot be tapped while Save is on its way', async () => {
      create(saved());
      updateCustomer.mockReturnValue(new Subject<CustomerResponse>());
      await save();

      expect(archiveButton()!.disabled).toBe(true);
      await click(archiveButton());
      expect(dialog()).toBeNull();
      expect(archiveCustomer).not.toHaveBeenCalled();
    });
  });

  describe('privacy', () => {
    it('logs nothing of what was typed, through a save, a failure, a conflict and a duplicate', async () => {
      const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
        vi.spyOn(console, method).mockImplementation(() => undefined),
      );
      create();
      await type(input('name'), 'Secret Name');
      await type(input('email'), 'secret@example.com');
      await type(input('phone-1'), '5552345678');
      await type(input('address-1'), '1 Secret Rd');
      await type(input('notes'), 'secret note');
      createCustomer.mockReturnValueOnce(NETWORK());
      createCustomer.mockReturnValueOnce(
        throwError(() =>
          problem(409, 'customer.duplicate_phone', { duplicate: { id: 'x', name: 'Other' } }),
        ),
      );
      createCustomer.mockReturnValueOnce(of(saved()));

      await save();
      await save();
      await saveAnyway();

      expect(savedEvents).toHaveLength(1);
      for (const spy of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
      vi.restoreAllMocks();
    });
  });
});
