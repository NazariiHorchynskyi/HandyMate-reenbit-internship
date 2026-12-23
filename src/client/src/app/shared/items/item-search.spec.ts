import { Named } from '../formatting/name-order';
import { searchItems } from './item-search';

/** Deliberately not in A–Z order, so an unchanged list can't pass a sort or search test by chance. */
const ITEMS: Named[] = [
  { id: '1', name: 'Paint touch-up' },
  { id: '2', name: 'AC repair' },
  { id: '3', name: '#2 filter' },
  { id: '4', name: 'Café cleaning' },
  { id: '5', name: 'Gutter cleaning' },
  { id: '6', name: '3/4" pipe' },
];

function found(text: string): string[] {
  return searchItems(ITEMS, text).map((item) => item.name);
}

describe('searchItems', () => {
  // An empty search keeps the list as given (Design Note 2.4-T2a, decision 3).
  it('keeps every item in the given order for an empty or spaces-only text', () => {
    const all = ITEMS.map((item) => item.name);
    expect(found('')).toEqual(all);
    expect(found('   ')).toEqual(all);
  });

  it('starts from one character: "a" finds every name that contains it', () => {
    expect(found('a')).toEqual(['Paint touch-up', 'AC repair', 'Café cleaning', 'Gutter cleaning']);
  });

  it('finds part of a word', () => {
    expect(found('filt')).toEqual(['#2 filter']);
  });

  it('ignores case and accents', () => {
    expect(found('AC REPAIR')).toEqual(['AC repair']);
    expect(found('ac repair')).toEqual(['AC repair']);
    expect(found('cafe')).toEqual(['Café cleaning']);
    expect(found('café')).toEqual(['Café cleaning']);
    expect(found('CAFÉ')).toEqual(['Café cleaning']);
  });

  it('finds the words in any order', () => {
    expect(found('filter 2')).toEqual(['#2 filter']);
    expect(found('2 filter')).toEqual(['#2 filter']);
    expect(found('repair AC')).toEqual(['AC repair']);
  });

  it('needs every word to match', () => {
    expect(found('AC paint')).toEqual([]);
  });

  it('ignores extra spaces between and around the words', () => {
    expect(found('  AC    repair  ')).toEqual(['AC repair']);
    expect(found('filter   2')).toEqual(['#2 filter']);
  });

  it('finds nothing when no name matches', () => {
    expect(found('roofing')).toEqual([]);
  });
});
