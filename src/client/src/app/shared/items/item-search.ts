import { fold } from '../formatting/fold';
import { Named } from '../formatting/name-order';

/**
 * The items whose Item name matches the search text, in the order they were given (Story 2.4 §2.2; Design Notes 2.4-T2a
 * and 2.4-T2b).
 *
 * - The text is split into words on whitespace (spaces, tabs, non-breaking spaces); an empty or blank text keeps
 *   every item.
 * - Every word must be found somewhere in the name, in any order, as part of a word ("filt" finds "#2 filter").
 * - Case and accents are ignored ("cafe" finds "Café cleaning").
 */
export function searchItems<T extends Named>(items: readonly T[], text: string): T[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [...items];
  }
  return items.filter((item) => {
    const name = fold(item.name);
    return words.every((word) => name.includes(word));
  });
}
