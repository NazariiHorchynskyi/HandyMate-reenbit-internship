import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { signal } from '@angular/core';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import {
  CUSTOMER_ADDRESS_MAX_LENGTH,
  CUSTOMER_ERROR,
  CUSTOMER_NAME_MAX_LENGTH,
  CUSTOMER_NOTES_MAX_LENGTH,
  CUSTOMER_OTHER_LABEL_MAX_LENGTH,
  CustomerAddressModel,
  CustomerModel,
  addressIsEmpty,
  addressTextErrors,
  cleanName,
  customerEmailErrors,
  customerPhoneErrors,
  customerSchema,
  emptyCustomerModel,
  nameErrors,
  notesErrors,
  onSiteNameErrors,
  otherLabelErrors,
  phoneForForm,
} from './customer-validators';

function address(overrides: Partial<CustomerAddressModel> = {}): CustomerAddressModel {
  return { text: '12 Oak St', label: 'Home', otherLabel: '', ...overrides };
}

function kinds(errors: { kind: string }[]): string[] {
  return errors.map((error) => error.kind);
}

describe('cleanName', () => {
  it('cleans like an address: curly quotes, trimmed ends, one space per run, a decomposed é composed', () => {
    expect(cleanName('  Mary   O’Brien \n')).toBe("Mary O'Brien");

    const decomposed = 'José';
    expect(decomposed).toHaveLength(5);
    expect(cleanName(decomposed)).toBe('José');
    expect(cleanName(decomposed)).toHaveLength(4);
  });
});

describe('nameErrors', () => {
  it(`accepts letters, digits, business signs, and up to ${CUSTOMER_NAME_MAX_LENGTH} characters counted after cleaning`, () => {
    for (const value of [
      'Ana Ruiz',
      "Mary-Jane O'Brien",
      'José García',
      'John Smith Jr.',
      'Zoë',
      'Smith & Sons',
      'Oak Street Rentals, LLC',
      '3M Property',
      '24/7 Plumbing (Main St)',
      'Ñandú',
      '李雷',
      ` ${'a'.repeat(CUSTOMER_NAME_MAX_LENGTH)} `,
    ]) {
      expect(nameErrors(value)).toEqual([]);
    }
  });

  it('asks for a name when empty, refuses a longer or invalid one, and gives both errors when both rules break, the length first', () => {
    for (const value of ['', '   ', '\t\n']) {
      expect(nameErrors(value)).toEqual([
        { kind: CUSTOMER_ERROR.nameRequired, message: 'Add a customer name.' },
      ]);
    }

    expect(nameErrors('a'.repeat(CUSTOMER_NAME_MAX_LENGTH + 1))).toEqual([
      {
        kind: CUSTOMER_ERROR.nameTooLong,
        message: errorMessageFor(ApiProblemDetailsCode.Customer_too_long),
      },
    ]);

    // A sign that is not allowed (# included) is refused, and so is a name without a letter or a digit.
    for (const value of ['John #2', 'a_b', 'a@b', '...', "'-'"]) {
      expect(kinds(nameErrors(value))).toEqual([CUSTOMER_ERROR.nameInvalid]);
    }

    expect(kinds(nameErrors('#'.repeat(CUSTOMER_NAME_MAX_LENGTH + 1)))).toEqual([
      CUSTOMER_ERROR.nameTooLong,
      CUSTOMER_ERROR.nameInvalid,
    ]);
  });
});

describe('onSiteNameErrors', () => {
  it('ignores an empty name and follows the rules of a Name for a typed one', () => {
    expect(onSiteNameErrors('  ')).toEqual([]);
    expect(onSiteNameErrors('Mike')).toEqual([]);
    expect(onSiteNameErrors('3M Crew')).toEqual([]);
    expect(kinds(onSiteNameErrors('Mike #2'))).toEqual([CUSTOMER_ERROR.nameInvalid]);
  });
});

describe('customerEmailErrors', () => {
  it('accepts a valid email with spaces around it, up to 254 characters, though the sign-up check would allow 256', () => {
    const at = (length: number) => `${'a'.repeat(length - '@example.com'.length)}@example.com`;

    expect(customerEmailErrors('  ana@example.com ')).toEqual([]);
    expect(customerEmailErrors(at(254))).toEqual([]);
    expect(kinds(customerEmailErrors(at(255)))).toEqual([CUSTOMER_ERROR.emailTooLong]);
  });

  it('asks for an email in the agreed words when empty, and refuses a malformed one', () => {
    expect(customerEmailErrors('  ')).toEqual([
      { kind: CUSTOMER_ERROR.emailRequired, message: 'Enter an email like name@example.com.' },
    ]);

    for (const value of ['ana', 'ana@', 'ana@example', 'a na@example.com']) {
      expect(customerEmailErrors(value)).toEqual([
        { kind: CUSTOMER_ERROR.emailInvalid, message: 'Enter an email like name@example.com.' },
      ]);
    }
  });
});

describe('customerPhoneErrors', () => {
  it('ignores an empty row, accepts 10 digits in any format, and refuses the rest with "Enter 10 digits."', () => {
    for (const value of [
      '',
      '   ',
      '(555) 234-5678',
      '555-234-5678',
      '555.234.5678',
      '5552345678',
      '+1 555 234 5678',
      '1 (555) 234-5678',
    ]) {
      expect(customerPhoneErrors(value)).toEqual([]);
    }

    for (const value of [
      '555 234 567',
      '55523456789',
      'abc',
      '(055) 234-5678',
      '555 134 5678',
      '555-234-5678 x1',
    ]) {
      expect(customerPhoneErrors(value)).toEqual([
        { kind: CUSTOMER_ERROR.phoneInvalid, message: 'Enter 10 digits.' },
      ]);
    }
  });
});

describe('addressIsEmpty', () => {
  it('is empty without text and without a typed Other label, and not otherwise', () => {
    expect(addressIsEmpty(address({ text: '' }))).toBe(true);
    expect(addressIsEmpty(address({ text: '  ' }))).toBe(true);
    expect(addressIsEmpty(address({ text: '', label: 'Other', otherLabel: '  ' }))).toBe(true);
    // A label typed before the pill was changed away from Other is ignored.
    expect(addressIsEmpty(address({ text: '', label: 'Work', otherLabel: 'Cabin' }))).toBe(true);

    expect(addressIsEmpty(address())).toBe(false);
    // The address is then missing.
    expect(addressIsEmpty(address({ text: '', label: 'Other', otherLabel: 'Cabin' }))).toBe(false);
  });
});

describe('addressTextErrors', () => {
  it('ignores an empty block, and accepts Unicode letters, digits, # and the signs', () => {
    expect(addressTextErrors(address({ text: '' }))).toEqual([]);

    for (const text of [
      '1208 Oak St, Austin, TX 78704',
      'Apt #4',
      `Calle Peña 12 (rear) 1/2 - "A&B" Frank's!`,
      'Straße 5',
      ` ${'a'.repeat(CUSTOMER_ADDRESS_MAX_LENGTH)} `,
    ]) {
      expect(addressTextErrors(address({ text }))).toEqual([]);
    }
  });

  it(`refuses other characters, ${CUSTOMER_ADDRESS_MAX_LENGTH + 1} characters, and a typed Other label without an address`, () => {
    for (const text of ['a@b', 'a;b', 'a_b', 'a*b', 'á́́ 1 ✓']) {
      expect(kinds(addressTextErrors(address({ text })))).toEqual([CUSTOMER_ERROR.addressInvalid]);
    }

    expect(
      kinds(addressTextErrors(address({ text: 'a'.repeat(CUSTOMER_ADDRESS_MAX_LENGTH + 1) }))),
    ).toEqual([CUSTOMER_ERROR.addressTooLong]);

    expect(addressTextErrors(address({ text: '', label: 'Other', otherLabel: 'Cabin' }))).toEqual([
      {
        kind: CUSTOMER_ERROR.addressRequired,
        message: errorMessageFor(ApiProblemDetailsCode.Customer_address_required),
      },
    ]);
  });
});

describe('otherLabelErrors', () => {
  const other = (otherLabel: string, text = '12 Oak St') =>
    address({ label: 'Other', otherLabel, text });

  it(`is checked only for Other in a filled block: required, ${CUSTOMER_OTHER_LABEL_MAX_LENGTH}/${CUSTOMER_OTHER_LABEL_MAX_LENGTH + 1} characters, the characters of an address`, () => {
    expect(otherLabelErrors(address({ label: 'Rental', otherLabel: '' }))).toEqual([]);
    expect(otherLabelErrors(other('', ''))).toEqual([]);

    expect(otherLabelErrors(other('  '))).toEqual([
      { kind: CUSTOMER_ERROR.otherLabelRequired, message: 'Add a label.' },
    ]);

    expect(otherLabelErrors(other('a'.repeat(CUSTOMER_OTHER_LABEL_MAX_LENGTH)))).toEqual([]);
    expect(kinds(otherLabelErrors(other('a'.repeat(CUSTOMER_OTHER_LABEL_MAX_LENGTH + 1))))).toEqual(
      [CUSTOMER_ERROR.otherLabelTooLong],
    );

    expect(otherLabelErrors(other("Mom's #2"))).toEqual([]);
    expect(kinds(otherLabelErrors(other('a;b')))).toEqual([CUSTOMER_ERROR.otherLabelInvalid]);
  });
});

describe('notesErrors', () => {
  it('has no error up to 1,000 characters after trimming, refuses 1,001 with the agreed text, and counts an emoji as 2', () => {
    for (const length of [0, 899, 900, CUSTOMER_NOTES_MAX_LENGTH]) {
      expect(notesErrors('a'.repeat(length))).toEqual([]);
    }
    expect(notesErrors(`  ${'a'.repeat(CUSTOMER_NOTES_MAX_LENGTH)}  `)).toEqual([]);

    expect(notesErrors('a'.repeat(CUSTOMER_NOTES_MAX_LENGTH + 1))).toEqual([
      { kind: CUSTOMER_ERROR.notesTooLong, message: 'Use up to 1,000 characters.' },
    ]);

    expect(notesErrors('😀'.repeat(500))).toEqual([]);
    expect(kinds(notesErrors('😀'.repeat(501)))).toEqual([CUSTOMER_ERROR.notesTooLong]);
  });
});

describe('form helpers', () => {
  it('phoneForForm formats 10 digits and shows nothing for none', () => {
    expect(phoneForForm('5552345678')).toBe('(555) 234-5678');
    expect(phoneForForm(null)).toBe('');
    expect(phoneForForm(undefined)).toBe('');
  });

  it('emptyCustomerModel has one phone row and one Home block, and each call its own copy', () => {
    const first = emptyCustomerModel();

    expect(first.phones).toEqual(['']);
    expect(first.addresses).toEqual([{ text: '', label: 'Home', otherLabel: '' }]);
    first.phones.push('x');
    expect(emptyCustomerModel().phones).toEqual(['']);
  });
});

describe('customerSchema', () => {
  function errorsOf(model: CustomerModel) {
    return TestBed.runInInjectionContext(() => {
      const tree = form(signal(model), customerSchema);
      return tree().errorSummary();
    });
  }

  function valid(): CustomerModel {
    return { ...emptyCustomerModel(), name: 'Ana Ruiz', email: 'ana@example.com' };
  }

  it('has no error for a valid Customer with empty optional rows, and marks Name and Email as required inputs, and nothing else', () => {
    expect(errorsOf(valid())).toEqual([]);

    TestBed.runInInjectionContext(() => {
      const tree = form(signal(valid()), customerSchema);
      expect(tree.name().required()).toBe(true);
      expect(tree.email().required()).toBe(true);
      expect(tree.onSiteName().required()).toBe(false);
      expect(tree.notes().required()).toBe(false);
    });
  });

  it('lists the errors in the order of the screen', () => {
    const model: CustomerModel = {
      name: '',
      email: 'x',
      phones: ['1', '', '2'],
      addresses: [
        { text: '', label: 'Other', otherLabel: 'Cabin' },
        { text: 'ok', label: 'Other', otherLabel: '' },
      ],
      onSiteName: '#',
      onSitePhone: '3',
      notes: 'a'.repeat(1001),
    };

    expect(kinds(errorsOf(model))).toEqual([
      CUSTOMER_ERROR.nameRequired,
      CUSTOMER_ERROR.emailInvalid,
      CUSTOMER_ERROR.phoneInvalid,
      CUSTOMER_ERROR.phoneInvalid,
      CUSTOMER_ERROR.addressRequired,
      CUSTOMER_ERROR.otherLabelRequired,
      CUSTOMER_ERROR.nameInvalid,
      CUSTOMER_ERROR.phoneInvalid,
      CUSTOMER_ERROR.notesTooLong,
    ]);
  });

  it('puts an Other label error under the label of its own block', () => {
    const model = valid();
    model.addresses = [
      { text: '12 Oak St', label: 'Home', otherLabel: '' },
      { text: '9 Elm St', label: 'Other', otherLabel: '' },
    ];

    const errors = errorsOf(model);

    expect(errors).toHaveLength(1);
    expect(errors[0].kind).toBe(CUSTOMER_ERROR.otherLabelRequired);
  });
});
