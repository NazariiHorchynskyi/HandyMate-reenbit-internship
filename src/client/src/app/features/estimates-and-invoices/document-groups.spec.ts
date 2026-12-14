import { ROWS, TODAY, estimateRow } from './estimates-and-invoices.testing';
import { groupDocuments, searchDocuments } from './document-groups';
import { INVOICE_ROWS, invoiceRow } from './invoices.testing';

/*
 * The two pure functions of both tabs of Estimates & Invoices (Design Note 4.13-T2, section 4.2; shared for the
 * Invoices tab in Design Note 5.5-T2, decision 2): the cases of the Estimates tab, then the same on Invoice rows.
 */

describe('groupDocuments', () => {
  function shape(items = ROWS, today = TODAY): [string, string[]][] {
    return groupDocuments(items, today).map((group) => [
      group.title,
      group.items.map((row) => row.number),
    ]);
  }

  it('puts today\'s and yesterday\'s Estimates under "Today" and "Yesterday", older ones under "Wed, Nov 25"', () => {
    expect(shape()).toEqual([
      ['Today', ['E-0047', 'E-0046']],
      ['Yesterday', ['E-0045']],
      ['Wed, Nov 25', ['E-0044', 'E-0043', 'E-0042']],
    ]);
  });

  it('keys each group by its created date', () => {
    expect(groupDocuments(ROWS, TODAY).map((group) => group.key)).toEqual([
      '2026-11-30',
      '2026-11-29',
      '2026-11-25',
    ]);
    expect(groupDocuments([], TODAY)).toEqual([]);
  });

  it('shows the groups and the cards newest first, whatever order they come in; one day keeps the server order', () => {
    const shuffled = [ROWS[5], ROWS[2], ROWS[0], ROWS[4], ROWS[1], ROWS[3]];

    expect(shape(shuffled)).toEqual([
      ['Today', ['E-0047', 'E-0046']],
      ['Yesterday', ['E-0045']],
      ['Wed, Nov 25', ['E-0042', 'E-0043', 'E-0044']],
    ]);
  });

  it('counts the days across a month end and adds the year to a day of another year', () => {
    const rows = [
      estimateRow({ id: 'a', number: 'E-0003', createdOn: '2027-01-01' }),
      estimateRow({ id: 'b', number: 'E-0002', createdOn: '2026-12-31' }),
      estimateRow({ id: 'c', number: 'E-0001', createdOn: '2025-12-31' }),
    ];

    expect(shape(rows, '2027-01-01')).toEqual([
      ['Today', ['E-0003']],
      ['Yesterday', ['E-0002']],
      ['Wed, Dec 31, 2025', ['E-0001']],
    ]);
  });
});

describe('searchDocuments', () => {
  function numbers(text: string): string[] {
    return searchDocuments(ROWS, text).map((row) => row.number);
  }

  it("finds a card by words of the Job title and the Customer's name together, in any order", () => {
    expect(numbers('faucet dana')).toEqual(['E-0047']);
    expect(numbers('dana faucet')).toEqual(['E-0047']);
    // Every word is needed: one that matches nothing leaves the card out.
    expect(numbers('faucet gazebo')).toEqual([]);
  });

  it('ignores case and accents', () => {
    expect(numbers('DANA')).toEqual(['E-0047']);
    expect(numbers('Pena')).toEqual(['E-0044']);
    expect(numbers('peña')).toEqual(['E-0044']);
  });

  it('finds part of a word in the title or the name, and keeps the server order', () => {
    expect(numbers('duct')).toEqual(['E-0044']);
    expect(numbers('repair')).toEqual(['E-0045', 'E-0043']);
  });

  it('does not search the number, the address, the status or the total', () => {
    expect(numbers('Dana')).toEqual(['E-0047']);
    expect(numbers('E-0047')).toEqual([]);
    expect(numbers('0047')).toEqual([]);
    expect(numbers('Oak St')).toEqual([]);
    expect(numbers('Pending')).toEqual([]);
    expect(numbers('214.49')).toEqual([]);
  });

  it('keeps every card for an empty text or spaces only', () => {
    expect(numbers('')).toEqual(ROWS.map((row) => row.number));
    expect(numbers('   ')).toEqual(ROWS.map((row) => row.number));
  });
});

// Added in 5.5-T2: the same functions on the Invoices of the layouts (Design Note 5.5-T2, section 4.6).
describe('groupDocuments and searchDocuments on Invoices', () => {
  function shape(items = INVOICE_ROWS): [string, string[]][] {
    return groupDocuments(items, TODAY).map((group) => [
      group.title,
      group.items.map((row) => row.number),
    ]);
  }

  function numbers(text: string): string[] {
    return searchDocuments(INVOICE_ROWS, text).map((row) => row.number);
  }

  it('groups the Invoices under "Today", "Yesterday" and "Wed, Nov 25", newest first, whatever order they come in', () => {
    expect(shape()).toEqual([
      ['Today', ['I-0003']],
      ['Yesterday', ['I-0002']],
      ['Wed, Nov 25', ['I-0001']],
    ]);
    expect(shape([INVOICE_ROWS[2], INVOICE_ROWS[0], INVOICE_ROWS[1]])).toEqual([
      ['Today', ['I-0003']],
      ['Yesterday', ['I-0002']],
      ['Wed, Nov 25', ['I-0001']],
    ]);
  });

  it('keeps the server order inside one day', () => {
    const rows = [
      invoiceRow({ id: 'a', number: 'I-0005' }),
      invoiceRow({ id: 'b', number: 'I-0004' }),
    ];

    expect(shape(rows)).toEqual([['Today', ['I-0005', 'I-0004']]]);
  });

  it("finds an Invoice by words of the Job title and the Customer's name, in any order, ignoring case and accents", () => {
    expect(numbers('duct')).toEqual(['I-0001']);
    expect(numbers('rosa DUCT')).toEqual(['I-0001']);
    expect(numbers('pena')).toEqual(['I-0001']);
    expect(numbers('tune marcus')).toEqual(['I-0002']);
    expect(numbers('gazebo')).toEqual([]);
  });

  it('does not search the number', () => {
    expect(numbers('I-0003')).toEqual([]);
  });

  it('keeps every Invoice when the search is cleared', () => {
    expect(numbers('')).toEqual(['I-0003', 'I-0002', 'I-0001']);
  });
});
