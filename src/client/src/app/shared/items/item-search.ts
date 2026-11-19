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
 * - The text is split into words on spaces; an empty or spaces-only text keeps every item.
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
 * that start with a digit, after Z; names equal when case is ignored are ordered by id (Story 2.4 §2.1; Design Note 2.4-T2a).
 *
 * Stub for 2.4-T2a: every pair is equal. 2.4-T2b writes the rule.
 */
export function compareItemNames(a: NamedItem, b: NamedItem): number {
  void a;
  void b;
  return 0;
}
