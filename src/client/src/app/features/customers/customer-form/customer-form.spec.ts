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
    ...overrides,
  };
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return { type: 't', title: 'x', status, code, ...extra };
}

function fieldProblem(errors: { field: string; code: string }[]) {
  return problem(400, 'validation.failed', { errors });
}

const NETWORK = () => throwError(() => new SwaggerException('Network', 0, '', {}, null));

describe('CustomerForm', () => {
  let fixture: ComponentFixture<CustomerForm>;
  let createCustomer: Mock<(body: CreateCustomerRequest) => Observable<CustomerResponse>>;
  let updateCustomer: Mock<
    (id: string, body: UpdateCustomerRequest) => Observable<CustomerResponse>
  >;
  let getCustomer: Mock<(id: string) => Observable<CustomerResponse>>;
  let toast: ToastService;
  let savedEvents: CustomerResponse[];
  let closedEvents: number;

  beforeEach(() => {
    createCustomer = vi.fn();
    updateCustomer = vi.fn();
    getCustomer = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CustomersClient, useValue: { createCustomer, updateCustomer, getCustomer } },
        // As the shell provides it.
        ToastService,
      ],
    });
    toast = TestBed.inject(ToastService);
    savedEvents = [];
    closedEvents = 0;
  });

  function create(customer?: CustomerResponse): void {
    fixture = TestBed.createComponent(CustomerForm);
    if (customer) {
      fixture.componentRef.setInput('customer', customer);
    }
    fixture.componentInstance.saved.subscribe((value) => savedEvents.push(value));
    fixture.componentInstance.closed.subscribe(() => closedEvents++);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function input(id: string): HTMLInputElement {
    return query<HTMLInputElement>(`#customer-${id}`)!;
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  function errorText(id: string): string | undefined {
    return query(`#customer-${id}-error`)?.textContent?.trim();
  }

  function banner(): HTMLElement | null {
    return query('.column > app-banner');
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

  async function save(): Promise<void> {
    button('Save')!.click();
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
    radios(block)
      .find((radio) => radio.value === label)!
      .click();
    await settle();
  }

  describe('New', () => {
    beforeEach(() => create());

    it('is a sheet titled "New customer" with the focus on Name, and Cancel and Save in the footer', () => {
      expect(query('app-sheet')).not.toBeNull();
      expect(query('[role="dialog"] h2')?.textContent?.trim()).toBe('New customer');
      expect(document.activeElement).toBe(input('name'));
      expect(query('.footer button.secondary')?.textContent?.trim()).toBe('Cancel');
      expect(query('.footer button[type="submit"]')?.textContent?.trim()).toBe('Save');
    });

    it('starts with one phone row and one Home address block, and nothing else filled in', () => {
      expect(input('name').value).toBe('');
      expect(input('email').value).toBe('');
      expect(input('phone-1').value).toBe('');
      expect(input('phone-2')).toBeNull();
      expect(input('address-1').value).toBe('');
      expect(input('address-2')).toBeNull();
      expect(radios(1).map((radio) => [radio.value, radio.checked])).toEqual([
        ['Home', true],
        ['Rental', false],
        ['Work', false],
        ['Other', false],
      ]);
      expect(input('address-1-other-label')).toBeNull();
      expect(input('on-site-name').value).toBe('');
      expect(input('on-site-phone').value).toBe('');
      expect(input('notes').value).toBe('');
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

      expect(query('label[for="customer-notes"]')?.textContent?.trim()).toBe(
        'Notes (only you see these)',
      );
      expect(query('.contact legend')?.textContent?.trim()).toBe('On-site contact');
      expect(query('.contact .hint')?.textContent?.trim()).toBe('Whoever meets you there.');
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

    it('shows no error before the first Save', async () => {
      await type(input('name'), '');
      await type(input('email'), 'nope');
      await type(input('phone-1'), '123');

      expect(root().querySelectorAll('app-field-error')).toHaveLength(0);
      expect(input('email').getAttribute('aria-invalid')).toBeNull();
    });
  });

  describe('Save a new customer', () => {
    beforeEach(() => create());

    it('sends a POST with only Name and Email, empty rows left out, and says Saved.', async () => {
      createCustomer.mockReturnValue(
        of(
          saved({
            phones: [],
            addresses: [],
            onSiteContactName: undefined,
            onSiteContactPhone: undefined,
            privateNotes: undefined,
            version: 0,
          }),
        ),
      );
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

    it('sends everything that was typed, cleaned, with phones as 10 digits', async () => {
      createCustomer.mockReturnValue(of(saved()));
      await type(input('name'), '  Mary   O’Brien ');
      await type(input('email'), ' ana@example.com ');
      await type(input('phone-1'), '(555) 234-5678');
      query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
      await settle();
      await type(input('phone-2'), '1 737 555 0100');
      await type(input('address-1'), '  12   Oak  St ');
      await pick(1, 'Rental');
      query<HTMLButtonElement>('.add')!.click();
      await settle();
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

    it('shows the cleaned fields and the saved phones formatted after a save', async () => {
      createCustomer.mockReturnValue(of(saved({ phones: ['5552345678'] })));
      await type(input('name'), '  Ana   Ruiz ');
      await type(input('email'), ' ana@example.com ');
      await type(input('phone-1'), '5552345678');

      await save();

      expect(input('name').value).toBe('Ana Ruiz');
      expect(input('email').value).toBe('ana@example.com');
      expect(input('phone-1').value).toBe('(555) 234-5678');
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

    it('sends the On-site contact when only one part is filled', async () => {
      createCustomer.mockReturnValue(of(saved()));
      await fillRequired();
      await type(input('on-site-name'), 'Mike');

      await save();

      const body = createCustomer.mock.calls[0][0];
      expect(body.onSiteContactName).toBe('Mike');
      expect(body.onSiteContactPhone).toBeUndefined();
    });

    it('sends a second Save as an edit of what the server answered, never as a second Customer', async () => {
      createCustomer.mockReturnValue(of(saved({ version: 0 })));
      updateCustomer.mockReturnValue(of(saved({ version: 1 })));
      await fillRequired();
      await save();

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
      expect(errorText('phone-1')).toBe('Enter 10 digits.');
      expect(createCustomer).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(input('name'));
      expect(input('name').getAttribute('aria-invalid')).toBe('true');
      expect(input('name').getAttribute('aria-describedby')).toBe('customer-name-error');
    });

    it('focuses the first error in screen order: Email, then a phone, then an address, then Notes', async () => {
      await type(input('name'), 'Ana');
      await type(input('email'), 'nope');
      await type(input('phone-1'), '123');
      await type(input('address-1'), 'a;b');
      await type(input('notes'), 'a'.repeat(1001));

      await save();
      expect(document.activeElement).toBe(input('email'));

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

    it('follows the typing once Save was tapped: the text goes when the value is fixed', async () => {
      await save();
      expect(errorText('name')).toBe('Add a customer name.');

      await type(input('name'), 'Ana');
      expect(errorText('name')).toBeUndefined();

      await type(input('email'), 'x');
      expect(errorText('email')).toBe('Enter an email like name@example.com.');
      await type(input('email'), 'ana@example.com');
      expect(errorText('email')).toBeUndefined();
    });

    it('checks every typed field and shows its own text under it: Name, a later phone, an Address, the On-site name and phone', async () => {
      await type(input('name'), 'Smith @ Sons');
      await type(input('email'), 'ana@example.com');
      query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
      await settle();
      await type(input('phone-2'), '555');
      await type(input('address-1'), 'a@b');
      await type(input('on-site-name'), 'Mike #2');
      await type(input('on-site-phone'), '12');

      await save();

      expect(errorText('name')).toBe(
        'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
      );
      expect(errorText('email')).toBeUndefined();
      expect(errorText('phone-1')).toBeUndefined();
      expect(errorText('phone-2')).toBe('Enter 10 digits.');
      expect(errorText('address-1')).toContain('Use only letters, numbers');
      expect(errorText('on-site-name')).toBe(
        'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
      );
      expect(errorText('on-site-phone')).toBe('Enter 10 digits.');
      expect(createCustomer).not.toHaveBeenCalled();

      await type(input('name'), 'a'.repeat(101));
      expect(errorText('name')).toContain('This is too long. Please shorten it.');
    });

    it('ignores empty phone and address rows', async () => {
      createCustomer.mockReturnValue(of(saved()));
      await fillRequired();
      query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
      await settle();
      query<HTMLButtonElement>('.add')!.click();
      await settle();

      await save();

      expect(root().querySelectorAll('app-field-error')).toHaveLength(0);
      expect(createCustomer.mock.calls[0][0].phones).toEqual([]);
      expect(createCustomer.mock.calls[0][0].addresses).toEqual([]);
    });

    describe('the Other label', () => {
      beforeEach(async () => {
        await fillRequired();
        await type(input('address-1'), '12 Oak St');
        await pick(1, 'Other');
      });

      it('opens a Label field with the focus in it, and asks for a label when it is empty', async () => {
        expect(input('address-1-other-label')).not.toBeNull();
        expect(query('label[for="customer-address-1-other-label"]')?.textContent?.trim()).toBe(
          'Label',
        );
        expect(document.activeElement).toBe(input('address-1-other-label'));
        expect(radios(1).find((radio) => radio.value === 'Other')!.checked).toBe(true);

        await save();

        expect(errorText('address-1-other-label')).toBe('Add a label.');
        expect(document.activeElement).toBe(input('address-1-other-label'));
        expect(createCustomer).not.toHaveBeenCalled();
      });

      it('accepts 20 characters, refuses 21 and lets the 21st be typed', async () => {
        createCustomer.mockReturnValue(of(saved()));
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
      it('shows no counter below 900 characters (counted trimmed), then the counter from 900, counted by string length', async () => {
        await type(input('notes'), 'a'.repeat(899));
        expect(query('.counter')).toBeNull();

        // Spaces that bring the raw length to 900 do not count.
        await type(input('notes'), `${'a'.repeat(899)} `);
        expect(query('.counter')).toBeNull();

        await type(input('notes'), 'a'.repeat(900));
        expect(query('.counter')?.textContent?.trim()).toBe('900 / 1,000');
        // With no error, the field is described by the counter alone.
        expect(input('notes').getAttribute('aria-describedby')).toBe('customer-notes-counter');

        await type(input('notes'), 'a'.repeat(912));
        expect(query('.counter')?.textContent?.trim()).toBe('912 / 1,000');
      });

      it('accepts 1,000 characters, also with a trailing space: the counter uses the trimmed length', async () => {
        createCustomer.mockReturnValue(of(saved()));
        await fillRequired();
        await type(input('notes'), 'a'.repeat(1000));
        expect(query('.counter')?.textContent?.trim()).toBe('1,000 / 1,000');
        expect(query('.counter')?.classList).not.toContain('over');

        await type(input('notes'), `${'a'.repeat(1000)} `);
        expect(query('.counter')?.textContent?.trim()).toBe('1,000 / 1,000');
        expect(query('.counter')?.classList).not.toContain('over');

        await save();

        expect(errorText('notes')).toBeUndefined();
        expect(createCustomer).toHaveBeenCalledTimes(1);
      });

      it('lets 1,001 be typed, shows the text and the counter in the error colour, and sends nothing', async () => {
        await fillRequired();
        await type(input('notes'), 'a'.repeat(1001));
        expect(input('notes').value).toHaveLength(1001);

        await save();

        expect(errorText('notes')).toBe('Use up to 1,000 characters.');
        expect(query('.counter')?.textContent?.trim()).toBe('1,001 / 1,000');
        expect(query('.counter')?.classList).toContain('over');
        expect(input('notes').getAttribute('aria-describedby')).toBe(
          'customer-notes-counter customer-notes-error',
        );
        expect(createCustomer).not.toHaveBeenCalled();
      });
    });
  });

  describe('phones and addresses', () => {
    beforeEach(() => create());

    it('adds phones up to 3, with Remove on the extra rows and + Add phone gone at 3, and removing a row keeps the others in order', async () => {
      const add = () => query<HTMLButtonElement>('app-phone-list .add-phone');
      add()!.click();
      await settle();
      add()!.click();
      await settle();

      expect(input('phone-3')).not.toBeNull();
      expect(add()).toBeNull();
      expect(query('label[for="customer-phone-2"]')?.textContent?.trim()).toBe('Second phone');
      expect(query('label[for="customer-phone-3"]')?.textContent?.trim()).toBe('Third phone');
      expect(root().querySelectorAll('app-phone-list .row button')).toHaveLength(2);

      await type(input('phone-1'), '5552345678');
      await type(input('phone-2'), '7375550100');
      await type(input('phone-3'), '2125550111');
      query<HTMLButtonElement>('button[aria-label="Remove second phone"]')!.click();
      await settle();

      expect(input('phone-3')).toBeNull();
      expect(input('phone-1').value).toBe('5552345678');
      expect(input('phone-2').value).toBe('2125550111');
    });

    it('adds addresses up to 3 with Home picked, each block its own radio group, and removing a block drops its label and sends the focus to + Add address', async () => {
      const add = () => query<HTMLButtonElement>('.add');
      add()!.click();
      await settle();
      expect(document.activeElement).toBe(input('address-2'));
      add()!.click();
      await settle();

      expect(input('address-3')).not.toBeNull();
      expect(add()).toBeNull();
      expect(query('label[for="customer-address-1"]')?.textContent?.trim()).toBe('Address');
      expect(query('label[for="customer-address-2"]')?.textContent?.trim()).toBe('Address 2');
      expect(radios(2).find((radio) => radio.checked)?.value).toBe('Home');
      expect(
        [...root().querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Remove'),
      ).toHaveLength(2);

      // One radio group per block, so the arrow keys move the choice inside it.
      expect(root().querySelectorAll('fieldset.pills')).toHaveLength(3);
      expect(radios(1).every((radio) => radio.type === 'radio')).toBe(true);
      expect(query('fieldset.pills legend')?.textContent?.trim()).toBe('Address label');
      expect(root().querySelectorAll('fieldset.pills legend')[1].textContent?.trim()).toBe(
        'Label of address 2',
      );
      await type(input('address-2'), '9 Elm St');
      await type(input('address-3'), '3 Pine St');
      await pick(2, 'Work');
      expect(radios(1).find((radio) => radio.checked)?.value).toBe('Home');
      expect(radios(2).find((radio) => radio.checked)?.value).toBe('Work');
      expect(radios(3).find((radio) => radio.checked)?.value).toBe('Home');

      query<HTMLButtonElement>('button[aria-label="Remove address 2"]')!.click();
      await settle();

      expect(input('address-3')).toBeNull();
      expect(input('address-2').value).toBe('3 Pine St');
      expect(radios(2).find((radio) => radio.checked)?.value).toBe('Home');
      expect(document.activeElement).toBe(button('+ Add address'));
    });
  });

  describe('Edit', () => {
    beforeEach(() => create(saved()));

    it('is a sheet titled "Edit customer", filled in, with the phones formatted; the nulls the API sends for empty fields are empty', () => {
      expect(query('[role="dialog"] h2')?.textContent?.trim()).toBe('Edit customer');
      expect(input('name').value).toBe('Ana Ruiz');
      expect(input('email').value).toBe('ana@example.com');
      expect(input('phone-1').value).toBe('(555) 234-5678');
      expect(input('phone-2').value).toBe('(737) 555-0100');
      expect(input('address-1').value).toBe('12 Oak St');
      expect(input('address-2').value).toBe('Back house');
      expect(radios(1).find((radio) => radio.checked)?.value).toBe('Home');
      expect(radios(2).find((radio) => radio.checked)?.value).toBe('Other');
      expect(input('address-2-other-label').value).toBe('Cabin');
      expect(input('on-site-name').value).toBe('Mike');
      expect(input('on-site-phone').value).toBe('(512) 555-0147');
      expect(input('notes').value).toBe('Dog is friendly');

      fixture.destroy();
      create(
        saved({
          phones: [],
          addresses: [],
          onSiteContactName: undefined,
          onSiteContactPhone: undefined,
          privateNotes: undefined,
        }),
      );

      expect(input('phone-1').value).toBe('');
      expect(input('address-1').value).toBe('');
      expect(radios(1).find((radio) => radio.checked)?.value).toBe('Home');
      expect(input('on-site-name').value).toBe('');
      expect(input('notes').value).toBe('');
    });

    it('sends a PUT with the version, toasts, hands the answer over, and sends the new version with the next Save', async () => {
      updateCustomer.mockReturnValueOnce(of(saved({ name: 'Ana R', version: 5 })));
      updateCustomer.mockReturnValueOnce(of(saved({ version: 6 })));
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
    });

    it('leaves out what was cleared: a removed phone, an emptied note, the On-site contact', async () => {
      updateCustomer.mockReturnValue(of(saved()));
      await type(input('notes'), '');
      await type(input('on-site-name'), '');
      await type(input('on-site-phone'), '');
      query<HTMLButtonElement>('button[aria-label="Remove second phone"]')!.click();
      await settle();

      await save();

      const body = updateCustomer.mock.calls[0][1];
      expect(body.phones).toEqual(['5552345678']);
      expect(body.privateNotes).toBeUndefined();
      expect(body.onSiteContactName).toBeUndefined();
      expect(body.onSiteContactPhone).toBeUndefined();
    });

    it('rebuilds from a new customer input (a refreshed card)', async () => {
      fixture.componentRef.setInput('customer', saved({ name: 'Ana Ruiz-Lee', version: 9 }));
      await settle();

      expect(input('name').value).toBe('Ana Ruiz-Lee');
    });
  });

  describe('modelOf', () => {
    it('is the empty form without a customer, with one row of each list, and takes Home for a label it does not know', () => {
      expect(modelOf(undefined).phones).toEqual(['']);
      expect(modelOf(undefined).addresses).toHaveLength(1);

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

      it('shows the danger banner with Try again, keeps what was typed and focuses the banner, also for a 500 and a proxy error without a body', async () => {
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
      });

      it('Try again saves once more and clears the banner', async () => {
        createCustomer.mockReturnValueOnce(NETWORK());
        createCustomer.mockReturnValueOnce(of(saved()));
        await save();

        [...root().querySelectorAll('app-banner button')]
          .find((b) => b.textContent?.trim() === 'Try again')!
          .dispatchEvent(new Event('click'));
        await settle();

        expect(createCustomer).toHaveBeenCalledTimes(2);
        expect(createCustomer.mock.calls[1][0]).toEqual(createCustomer.mock.calls[0][0]);
        expect(banner()).toBeNull();
        expect(savedEvents).toHaveLength(1);
      });

      it('clears the banner when Save is tapped again', async () => {
        createCustomer.mockReturnValueOnce(NETWORK());
        createCustomer.mockReturnValueOnce(of(saved()));
        await save();
        expect(banner()).not.toBeNull();

        await save();

        expect(banner()).toBeNull();
        expect(createCustomer).toHaveBeenCalledTimes(2);
      });
    });

    describe('409 resource.changed_elsewhere', () => {
      const conflict = () => throwError(() => problem(409, 'resource.changed_elsewhere'));

      beforeEach(async () => {
        create(saved());
        updateCustomer.mockReturnValue(conflict());
        await type(input('name'), 'Typed Name');
        await save();
      });

      function reload(): void {
        [...root().querySelectorAll('app-banner button')]
          .find((b) => b.textContent?.trim() === 'Reload')!
          .dispatchEvent(new Event('click'));
      }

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

        reload();
        await settle();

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
        reload();
        await settle();

        expect(input('name').value).toBe('Typed Name');
        expect(banner()!.textContent).toContain("Couldn't load. Check your signal and try again.");
        expect(banner()!.classList).toContain('banner-danger');
        expect(banner()!.textContent).toContain('Try again');
        expect(banner()!.textContent).not.toContain('Reload');

        getCustomer.mockReturnValueOnce(of(saved({ name: 'Back Again', version: 8 })));
        [...root().querySelectorAll('app-banner button')]
          .find((b) => b.textContent?.trim() === 'Try again')!
          .dispatchEvent(new Event('click'));
        await settle();

        expect(getCustomer).toHaveBeenCalledTimes(2);
        expect(input('name').value).toBe('Back Again');
        expect(banner()).toBeNull();
      });

      it('says the customer is gone when the read gives a 404', async () => {
        getCustomer.mockReturnValue(throwError(() => problem(404, 'resource.not_found')));

        reload();
        await settle();

        expect(banner()!.textContent).toContain('This customer no longer exists.');
        expect(root().querySelectorAll('app-banner button')).toHaveLength(0);
        expect(input('name').value).toBe('Typed Name');
      });
    });

    it('404, 429 and a 400 without field errors show the text of the code as a banner, 404 with no action, and keep what was typed', async () => {
      create(saved());
      await type(input('name'), 'Typed Name');

      updateCustomer.mockReturnValueOnce(throwError(() => problem(404, 'resource.not_found')));
      await save();
      expect(banner()!.classList).toContain('banner-danger');
      expect(banner()!.textContent).toContain('This customer no longer exists.');
      expect(banner()!.querySelector('button, a')).toBeNull();
      expect(input('name').value).toBe('Typed Name');

      updateCustomer.mockReturnValueOnce(throwError(() => problem(429, 'rate_limit.exceeded')));
      await save();
      expect(banner()!.textContent).toContain(
        'Too many attempts. Please wait a few minutes and try again.',
      );
      expect(input('name').value).toBe('Typed Name');

      updateCustomer.mockReturnValueOnce(throwError(() => problem(400, 'validation.failed')));
      await save();
      expect(banner()!.textContent).toContain('Some fields are not filled in correctly.');
      expect(input('name').value).toBe('Typed Name');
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

        expect(errorText('name')).toBe(
          'Use only letters, numbers, spaces and these signs: . , \' " & / ( ) ! -',
        );
        expect(errorText('email')).toBe('Enter an email like name@example.com.');
        expect(document.activeElement).toBe(input('name'));
        expect(banner()).toBeNull();

        await type(input('name'), 'Ana Ruiz-Lee');

        expect(errorText('name')).toBeUndefined();
      });

      it('maps phones[i] and addresses[i] to the rows that were sent (empty ones are not sent), and puts On-site and Notes texts under their fields', async () => {
        query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
        await settle();
        query<HTMLButtonElement>('.add')!.click();
        await settle();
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
        expect(errorText('phone-2')).toBe('Enter 10 digits.');
        expect(errorText('address-1')).toBeUndefined();
        expect(errorText('address-2')).toContain('Use only letters, numbers');
        expect(errorText('address-2-other-label')).toBe('Add a label.');
        expect(errorText('on-site-phone')).toBe('Enter 10 digits.');
        expect(errorText('notes')).toBe('Use up to 1,000 characters.');
        expect(document.activeElement).toBe(input('phone-2'));
      });
    });
  });

  describe('a duplicate phone', () => {
    const duplicate = (name = 'Ana Ruiz') =>
      throwError(() =>
        problem(409, 'customer.duplicate_phone', { duplicate: { id: 'other-id', name } }),
      );

    function duplicateBanner(): HTMLElement | null {
      return query('.group > app-banner');
    }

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

    it('Save anyway shows busy while on its way, repeats the save with saveAnyway: true, and saves', async () => {
      await startNew();
      const pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(pending);
      await save();

      duplicateBanner()!.querySelector('button')!.click();
      await settle();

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

      duplicateBanner()!.querySelector('button')!.click();
      await settle();

      expect(updateCustomer.mock.calls[1][1]).toMatchObject({ saveAnyway: true, version: 4 });
      expect(savedEvents).toHaveLength(1);
    });

    it('keeps the banner for an empty row, another field or the same number in another format, clears it for a new number, and the next save carries no flag', async () => {
      await startNew();
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(of(saved()));
      await save();
      expect(duplicateBanner()).not.toBeNull();

      query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
      await settle();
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
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(duplicate());
      createCustomer.mockReturnValueOnce(duplicate());
      await save();
      duplicateBanner()!.querySelector('button')!.click();
      await settle();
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
      duplicateBanner()!.querySelector('button')!.click();
      await settle();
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

      duplicateBanner()!.querySelector('button')!.click();
      await settle();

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
    let pending: Subject<CustomerResponse>;

    beforeEach(async () => {
      create();
      await fillRequired();
      pending = new Subject<CustomerResponse>();
      createCustomer.mockReturnValue(pending);
      await save();
    });

    it('shows a spinner on Save, disables it and makes the fields read-only, sends nothing for a second Save, does not close, and is free again after the answer', async () => {
      const submit = button('Save')!;

      expect(submit.disabled).toBe(true);
      expect(submit.getAttribute('aria-busy')).toBe('true');
      expect(submit.querySelector('app-spinner')).not.toBeNull();
      expect(input('name').readOnly).toBe(true);
      expect(input('email').readOnly).toBe(true);
      expect(input('notes').readOnly).toBe(true);
      expect(button('Cancel')!.disabled).toBe(true);
      expect(button('+ Add phone')!.disabled).toBe(true);
      expect(button('+ Add address')!.disabled).toBe(true);
      expect(radios(1).every((radio) => radio.disabled)).toBe(true);
      expect(query('[role="status"]')?.textContent).toContain('Saving the customer');

      // A second Save, Enter or retry sends nothing.
      query<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
      expect(createCustomer).toHaveBeenCalledTimes(1);

      // Esc, ✕ and the scrim do not close it.
      query('.dialog')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      query<HTMLButtonElement>('.close')!.click();
      query<HTMLElement>('.scrim')!.click();
      await settle();
      expect(closedEvents).toBe(0);
      expect(query('.discard')).toBeNull();

      pending.next(saved());
      pending.complete();
      await flush();

      expect(button('Save')!.disabled).toBe(false);
      expect(input('name').readOnly).toBe(false);
    });
  });

  describe('Cancel and the Discard prompt', () => {
    function pressEscape(): void {
      query('.dialog')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    }

    it('closes at once on Cancel, Esc, ✕ and the scrim when nothing changed', async () => {
      create(saved());

      button('Cancel')!.click();
      await settle();
      expect(closedEvents).toBe(1);

      pressEscape();
      await settle();
      expect(closedEvents).toBe(2);

      query<HTMLButtonElement>('.close')!.click();
      await settle();
      expect(closedEvents).toBe(3);

      query<HTMLElement>('.scrim')!.click();
      await settle();
      expect(closedEvents).toBe(4);
      expect(query('.discard')).toBeNull();
    });

    describe('with changes', () => {
      beforeEach(async () => {
        create();
        await type(input('name'), 'Ana');
      });

      it('asks "Discard changes?" in the footer with Discard and Keep editing, on Cancel', async () => {
        button('Cancel')!.click();
        await settle();

        expect(closedEvents).toBe(0);
        expect(query('.footer .discard')?.textContent?.trim()).toBe('Discard changes?');
        expect(query('.footer .discard')?.getAttribute('role')).toBe('alert');
        expect(query('.footer button.danger')?.textContent?.trim()).toBe('Discard');
        expect(button('Keep editing')).toBeDefined();
        expect(button('Cancel')).toBeUndefined();
        expect(button('Save')).toBeUndefined();
        expect(document.activeElement).toBe(button('Keep editing'));
      });

      it('ignores the scrim, asks on Esc and ✕, and takes Esc while the prompt shows as Keep editing', async () => {
        query<HTMLElement>('.scrim')!.click();
        await settle();
        expect(closedEvents).toBe(0);
        expect(query('.discard')).toBeNull();

        pressEscape();
        await settle();
        expect(query('.discard')).not.toBeNull();
        expect(closedEvents).toBe(0);

        pressEscape();
        await settle();
        expect(query('.discard')).toBeNull();
        expect(closedEvents).toBe(0);

        query<HTMLButtonElement>('.close')!.click();
        await settle();
        expect(query('.discard')).not.toBeNull();
        expect(closedEvents).toBe(0);
      });

      it('Discard closes, and nothing is kept as a draft', async () => {
        button('Cancel')!.click();
        await settle();

        button('Discard')!.click();
        await settle();

        expect(closedEvents).toBe(1);
        expect(createCustomer).not.toHaveBeenCalled();
      });

      it('Keep editing goes back to Cancel and Save, keeps what was typed and focuses Cancel', async () => {
        button('Cancel')!.click();
        await settle();

        button('Keep editing')!.click();
        await settle();

        expect(query('.discard')).toBeNull();
        expect(button('Cancel')).toBeDefined();
        expect(button('Save')).toBeDefined();
        expect(input('name').value).toBe('Ana');
        expect(document.activeElement).toBe(button('Cancel'));
        expect(closedEvents).toBe(0);
      });

      it('asks no more when the typing is undone: no change, no prompt', async () => {
        await type(input('name'), '');

        button('Cancel')!.click();
        await settle();

        expect(closedEvents).toBe(1);
      });
    });

    it('closes at once, also on the scrim, after blank rows were added: no phone or address typed is no change', async () => {
      create();
      query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
      await settle();
      query<HTMLButtonElement>('.add')!.click();
      await settle();

      query<HTMLElement>('.scrim')!.click();
      await settle();
      expect(closedEvents).toBe(1);

      button('Cancel')!.click();
      await settle();

      expect(query('.discard')).toBeNull();
      expect(closedEvents).toBe(2);
    });

    it('asks when a number or an address was typed in an added row, or a label changed', async () => {
      create();
      query<HTMLButtonElement>('app-phone-list .add-phone')!.click();
      await settle();
      await type(input('phone-2'), '5552345678');

      button('Cancel')!.click();
      await settle();
      expect(query('.discard')).not.toBeNull();
      button('Keep editing')!.click();
      await settle();

      await type(input('phone-2'), '');
      query<HTMLButtonElement>('.add')!.click();
      await settle();
      await type(input('address-2'), '9 Elm St');
      button('Cancel')!.click();
      await settle();
      expect(query('.discard')).not.toBeNull();

      fixture.destroy();
      create(saved());
      await pick(1, 'Work');

      button('Cancel')!.click();
      await settle();

      expect(query('.discard')).not.toBeNull();
    });

    it('is not "changed" after a successful save', async () => {
      create();
      createCustomer.mockReturnValue(of(saved()));
      await fillRequired();
      await save();

      button('Cancel')!.click();
      await settle();

      expect(closedEvents).toBe(1);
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
      query<HTMLButtonElement>('.group > app-banner button')!.click();
      await settle();

      expect(savedEvents).toHaveLength(1);
      for (const spy of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
      vi.restoreAllMocks();
    });
  });
});
