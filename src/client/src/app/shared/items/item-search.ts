/** A catalog item as far as search and sort need it; My Items and the Item picker pass their own item type. */
export interface NamedItem {
  readonly id: string;
  readonly name: string;
}

/**
 * The items whose Item name matches the search text, in the order they were given (Story 2.4 §2.2; Design Note 2.4-T2a).
 *
 * Stub for 2.4-T2a: returns the items unchanged. 2.4-T2b writes the rule.
 */
export function searchItems<T extends NamedItem>(items: readonly T[], text: string): T[] {
  void text;
  return [...items];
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
