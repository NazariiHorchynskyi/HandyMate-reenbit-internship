import { NamedItem, compareItemNames, searchItems } from './item-search';

/** Deliberately not in A–Z order, so an unchanged list can't pass a sort or search test by chance. */
const ITEMS: NamedItem[] = [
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

function sorted(items: NamedItem[]): NamedItem[] {
  return [...items].sort(compareItemNames);
}

function sortedNames(names: string[]): string[] {
  return sorted(names.map((name, index) => ({ id: String(index), name }))).map((item) => item.name);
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

describe('compareItemNames', () => {
  it('sorts A–Z ignoring case', () => {
    expect(sortedNames(['Drain cleaning', 'caulking', 'Attic fan'])).toEqual([
      'Attic fan',
      'caulking',
      'Drain cleaning',
    ]);
  });

  it('puts names that start with a symbol, then names that start with a digit, after Z', () => {
    expect(sortedNames(['3/4" pipe', '#2 filter', 'Zinc', 'apple'])).toEqual([
      'apple',
      'Zinc',
      '#2 filter',
      '3/4" pipe',
    ]);
    // "@" comes after the digits in character code order, so this also fails a plain code order after Z.
    expect(sortedNames(['1st floor', '@home visit', 'Zinc', 'apple'])).toEqual([
      'apple',
      'Zinc',
      '@home visit',
      '1st floor',
    ]);
  });

  it('keeps items with the same name in a stable order by id', () => {
    const items = [
      { id: 'b', name: 'Deck staining' },
      { id: 'a', name: 'Deck staining' },
    ];
    expect(sorted(items).map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('treats names that differ only in case as the same name, ordered by id', () => {
    const upperFirst = [
      { id: 'b', name: 'Deck staining' },
      { id: 'a', name: 'deck staining' },
    ];
    const lowerFirst = [
      { id: 'b', name: 'deck staining' },
      { id: 'a', name: 'Deck staining' },
    ];
    expect(sorted(upperFirst).map((item) => item.id)).toEqual(['a', 'b']);
    expect(sorted(lowerFirst).map((item) => item.id)).toEqual(['a', 'b']);
  });

  // Design Note 2.4-T2b, decision 3: the accent is folded away before the group is chosen.
  it('sorts a name that starts with an accented letter with its base letter', () => {
    expect(sortedNames(['Fan repair', 'Éclair', '#2 filter', 'Drain cleaning'])).toEqual([
      'Drain cleaning',
      'Éclair',
      'Fan repair',
      '#2 filter',
    ]);
  });

  it('treats names that differ only in accents as the same name, ordered by id', () => {
    const items = [
      // A plain character order would put "Emile" first; the ids prove the names are compared as equal.
      { id: 'b', name: 'Emile' },
      { id: 'a', name: 'Émile' },
    ];
    expect(sorted(items).map((item) => item.id)).toEqual(['a', 'b']);
  });
});
