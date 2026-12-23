import { fold } from './fold';

/** A record with a name, a Customer or a catalog item, as far as the order and the item search need it. */
export interface Named {
  readonly id: string;
  readonly name: string;
}

/**
 * The order of every list of names (BUG-048): Customers, Archived customers, Choose customer, My Items and Choose items.
 *
 * - Names that start with a letter A–Z, then with a digit 0–9, then with anything else: a sign, a non-Latin
 *   letter, or a Latin letter that does not split into a letter and an accent ("Ł", "Ø", "Æ").
 * - Inside a group by name. Case and accents are ignored: "Éclair" sorts with E, and "Émile" and "Emile" are the same
 *   name. Names compare as text ("10 ft hose" before "2 ft hose"), by character code after folding and not by the
 *   device's locale, so the order is the same in every browser.
 * - The same name is ordered by id.
 */
export function compareNames(a: Named, b: Named): number {
  const nameA = fold(a.name);
  const nameB = fold(b.name);
  return (
    nameGroup(nameA) - nameGroup(nameB) || compareText(nameA, nameB) || compareText(a.id, b.id)
  );
}

function nameGroup(foldedName: string): number {
  if (/^[a-z]/.test(foldedName)) {
    return 0;
  }
  return /^[0-9]/.test(foldedName) ? 1 : 2;
}

function compareText(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
