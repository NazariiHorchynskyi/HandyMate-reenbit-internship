import { Named, compareNames } from './name-order';

function sorted(records: Named[]): Named[] {
  return [...records].sort(compareNames);
}

function sortedNames(names: string[]): string[] {
  return sorted(names.map((name, index) => ({ id: String(index), name }))).map(({ name }) => name);
}

function sortedIds(records: Named[]): string[] {
  return sorted(records).map(({ id }) => id);
}

describe('compareNames', () => {
  it('sorts A–Z ignoring case', () => {
    expect(sortedNames(['Drain cleaning', 'caulking', 'Attic fan'])).toEqual([
      'Attic fan',
      'caulking',
      'Drain cleaning',
    ]);
  });

  // BUG-048: letters A–Z, then digits 0–9, then everything else.
  it('puts names that start with a digit after Z, and names that start with a sign after the digits', () => {
    expect(sortedNames(['(1) Cleaning', '7 Stars', 'Zed', 'apple'])).toEqual([
      'apple',
      'Zed',
      '7 Stars',
      '(1) Cleaning',
    ]);
    // "#" comes before the digits in character code order and "@" after them, so a plain code order fails.
    expect(sortedNames(['@home visit', '#2 filter', '1st floor', 'Zinc'])).toEqual([
      'Zinc',
      '1st floor',
      '#2 filter',
      '@home visit',
    ]);
  });

  it('puts names that start with a non-Latin letter last, and an accented letter with its base letter', () => {
    expect(sortedNames(['Жук', '1st', 'Éclair', 'Fan', 'Drain'])).toEqual([
      'Drain',
      'Éclair',
      'Fan',
      '1st',
      'Жук',
    ]);
  });

  it('puts names that start with a Latin letter that does not split (Ł, Ø, Æ) after the digits', () => {
    expect(sortedNames(['Łukasz', 'Øst', 'Ærø', '1st', 'Zed'])).toEqual([
      'Zed',
      '1st',
      'Ærø',
      'Øst',
      'Łukasz',
    ]);
  });

  it('compares numbers as text', () => {
    expect(sortedNames(['2 ft hose', '10 ft hose'])).toEqual(['10 ft hose', '2 ft hose']);
  });

  it('orders the same name by id', () => {
    expect(
      sortedIds([
        { id: 'b', name: 'Deck staining' },
        { id: 'a', name: 'Deck staining' },
      ]),
    ).toEqual(['a', 'b']);
  });

  it.each([
    ['case', 'Deck staining', 'deck staining'],
    ['case, the other way round', 'deck staining', 'Deck staining'],
    // A plain character order would put "Emile" first; the ids prove the names are compared as equal.
    ['accents', 'Emile', 'Émile'],
  ])('treats names that differ only in %s as the same name, ordered by id', (_, first, second) => {
    expect(
      sortedIds([
        { id: 'b', name: first },
        { id: 'a', name: second },
      ]),
    ).toEqual(['a', 'b']);
  });
});
