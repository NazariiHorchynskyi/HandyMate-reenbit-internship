import { fold } from '../formatting/fold';

/** A catalog item as far as search and sort need it; My Items and the Item picker pass their own item type. */
export interface NamedItem {
  readonly id: string;
  readonly name: string;
}

/**
 * The items whose Item name matches the search text, in the order they were given (Story 2.4 §2.2; Design Notes 2.4-T2a
 * and 2.4-T2b).
 *
 * - The text is split into words on whitespace (spaces, tabs, non-breaking spaces); an empty or blank text keeps
 *   every item.
 * - Every word must be found somewhere in the name, in any order, as part of a word ("filt" finds "#2 filter").
 * - Case and accents are ignored ("cafe" finds "Café cleaning").
 */
export function searchItems<T extends NamedItem>(items: readonly T[], text: string): T[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [...items];
  }
  return items.filter((item) => {
    const name = fold(item.name);
    return words.every((word) => name.includes(word));
  });
}

/**
 * Compares two items for the My Items order: A–Z by Item name, case ignored; names that start with a symbol, then names
 * that start with a digit, after Z; names equal when case is ignored are ordered by id (Story 2.4 §2.1; Design Notes
 * 2.4-T2a and 2.4-T2b).
 *
 * Accents are ignored too: "Éclair" sorts with E, and "Émile" and "Emile" are the same name. Names compare by character
 * code after folding, not by the device's locale, so the order is the same in every browser.
 */
export function compareItemNames(a: NamedItem, b: NamedItem): number {
  const nameA = fold(a.name);
  const nameB = fold(b.name);
  return (
    nameGroup(nameA) - nameGroup(nameB) || compareCodes(nameA, nameB) || compareCodes(a.id, b.id)
  );
}

/** Letters first, then names that start with a symbol, then names that start with a digit. */
function nameGroup(foldedName: string): number {
  if (/^\p{L}/u.test(foldedName)) {
    return 0;
  }
  return /^[0-9]/.test(foldedName) ? 2 : 1;
}

function compareCodes(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
