import { CustomerListItemResponse } from '../../api/generated/api-client';
import {
  ARCHIVED_CUSTOMER_NOUN,
  counterText,
  matchCustomers,
  searchCustomers,
} from './customer-search';

function item(
  name: string,
  phones: string[] = [],
  firstAddress?: string,
): CustomerListItemResponse {
  return { id: name, name, email: 'customer@example.com', phones, firstAddress };
}

const ITEMS = [
  item('Ana Ruiz', ['5550101111']),
  item('José Ortiz', ['5550104417', '5552345678']),
  item('Mike Lee', [], '12 Oak St, Apt 2'),
  item('Zoe Park'),
];

function names(text: string): string[] {
  return searchCustomers(ITEMS, text).map((row) => row.name);
}

describe('searchCustomers', () => {
  it('keeps every row for an empty or blank text', () => {
    expect(names('')).toEqual(['Ana Ruiz', 'José Ortiz', 'Mike Lee', 'Zoe Park']);
    expect(names('   ')).toHaveLength(4);
  });

  it('finds part of a name in any case and without accents', () => {
    expect(names('  ORT ')).toEqual(['José Ortiz']);
    expect(names('jose')).toEqual(['José Ortiz']);
    expect(names('josé')).toEqual(['José Ortiz']);
    expect(names('Greg')).toEqual([]);
  });

  it('finds the digits anywhere in any phone, typed in any format, and shows the phone that matched', () => {
    expect(searchCustomers(ITEMS, '234')).toEqual([
      { id: 'José Ortiz', name: 'José Ortiz', meta: '(555) 234-5678' },
    ]);
    expect(names('(555) 010-')).toEqual(['Ana Ruiz', 'José Ortiz']);
    expect(searchCustomers(ITEMS, '555-01')[1].meta).toBe('(555) 010-4417');
  });

  it('does not search phones when the text has a letter', () => {
    expect(names('Apt 2')).toEqual([]);
  });

  it('shows the first phone, else the first Address, else no meta line', () => {
    expect(searchCustomers(ITEMS, '').map((row) => row.meta)).toEqual([
      '(555) 010-1111',
      '(555) 010-4417',
      '12 Oak St, Apt 2',
      undefined,
    ]);
  });

  it('keeps the Customers rows to the id, the name and the meta line: never the email, which is not searched', () => {
    for (const row of searchCustomers(ITEMS, '')) {
      expect(Object.keys(row).sort()).toEqual(['id', 'meta', 'name']);
    }
    expect(names('customer@example')).toEqual([]);
    expect(names('example.com')).toEqual([]);
  });
});

describe('matchCustomers', () => {
  // BUG-048: the order of My Items, so every list of names is sorted the same way.
  it('sorts letters A–Z, then digits, then everything else, and leaves the given list as it was', () => {
    const given = [item('(1) Cleaning'), item('7 Stars'), item('Zed'), item('Жук'), item('apple')];
    const before = [...given];

    expect(matchCustomers(given, '').map((match) => match.customer.name)).toEqual([
      'apple',
      'Zed',
      '7 Stars',
      '(1) Cleaning',
      'Жук',
    ]);
    expect(given).toEqual(before);
    expect(matchCustomers(given, 'e').map((match) => match.customer.name)).toEqual([
      'apple',
      'Zed',
      '(1) Cleaning',
    ]);
  });

  it('returns the whole Customer and the phone that matched, else the first, else none', () => {
    const all = matchCustomers(ITEMS, '');
    expect(all.map((match) => match.customer)).toEqual(ITEMS);
    expect(all.map((match) => match.phone)).toEqual([
      '5550101111',
      '5550104417',
      undefined,
      undefined,
    ]);
    expect(matchCustomers(ITEMS, '(555) 234')).toEqual([
      { customer: ITEMS[1], phone: '5552345678' },
    ]);
  });

  it('finds by the name and by phone digits only, as searchCustomers', () => {
    for (const text of ['', 'ort', 'JOSE', '010', '555-01', 'Apt 2', 'customer@example', 'zz']) {
      expect(matchCustomers(ITEMS, text).map((match) => match.customer.id)).toEqual(
        searchCustomers(ITEMS, text).map((row) => row.id),
      );
    }
  });
});

describe('counterText', () => {
  // Added in 4.13-T2 (Design Note 4.13-T2, section 4.3 item 5): the Estimates tab's words, with and without a search.
  it('uses the noun of a search when one is given: "3 estimates found", "1 estimate found", "0 estimates found"', () => {
    const estimates = { one: 'estimate', many: 'estimates' };

    expect(counterText(6, false, estimates, estimates)).toBe('6 estimates');
    expect(counterText(1, false, estimates, estimates)).toBe('1 estimate');
    expect(counterText(3, true, estimates, estimates)).toBe('3 estimates found');
    expect(counterText(1, true, estimates, estimates)).toBe('1 estimate found');
    expect(counterText(0, true, estimates, estimates)).toBe('0 estimates found');
  });

  it('counts customers, and found customers while searching, in the singular for one', () => {
    expect(counterText(9, false)).toBe('9 customers');
    expect(counterText(1, false)).toBe('1 customer');
    expect(counterText(0, false)).toBe('0 customers');
    expect(counterText(2, true)).toBe('2 customers found');
    expect(counterText(1, true)).toBe('1 customer found');
    expect(counterText(0, true)).toBe('0 customers found');
  });

  it('names archived customers without a search, and still says customers found while searching', () => {
    expect(counterText(3, false, ARCHIVED_CUSTOMER_NOUN)).toBe('3 archived customers');
    expect(counterText(1, false, ARCHIVED_CUSTOMER_NOUN)).toBe('1 archived customer');
    expect(counterText(0, false, ARCHIVED_CUSTOMER_NOUN)).toBe('0 archived customers');
    expect(counterText(2, true, ARCHIVED_CUSTOMER_NOUN)).toBe('2 customers found');
    expect(counterText(1, true, ARCHIVED_CUSTOMER_NOUN)).toBe('1 customer found');
    expect(counterText(2, false, { one: 'person', many: 'people' })).toBe('2 people');
  });
});
