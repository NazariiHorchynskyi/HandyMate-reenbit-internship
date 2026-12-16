import { formatVisitDay } from '../../shared/formatting/date';
import { fold } from '../../shared/formatting/fold';

/** One group of a list: the day the documents were made, its heading and its cards in the order to show. */
export interface DocumentGroup<T> {
  /** The created date, `yyyy-MM-dd`. */
  readonly key: string;
  /** "Today", "Yesterday", else "Wed, Nov 25" (with the year when it is not this year). */
  readonly title: string;
  readonly items: readonly T[];
}

/**
 * The groups of a list (Estimates or Invoices) by the created date, counted from `today` (the Provider's date), newest
 * first. Inside a day the cards keep the order they came in (the server's: number, newest first). One function for
 * both tabs (Design Note 5.5-T2, decision 2).
 */
export function groupDocuments<T extends { readonly createdOn: string }>(
  items: readonly T[],
  today: string,
): DocumentGroup<T>[] {
  const byDay = new Map<string, T[]>();
  for (const item of items) {
    const day = byDay.get(item.createdOn);
    if (day) {
      day.push(item);
    } else {
      byDay.set(item.createdOn, [item]);
    }
  }
  // `yyyy-MM-dd` sorts as text; newest day first.
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([key, grouped]) => ({ key, title: formatVisitDay(key, today), items: grouped }));
}

/**
 * The documents whose Job title and Customer's name together contain every word of `text` (any order, case and
 * accents ignored); the number, the address, the status and the total are not searched. An empty text keeps them all.
 */
export function searchDocuments<
  T extends { readonly jobTitle: string; readonly customerName: string },
>(items: readonly T[], text: string): T[] {
  const words = fold(text.trim())
    .split(/\s+/)
    .filter((word) => word !== '');
  if (words.length === 0) {
    return [...items];
  }
  return items.filter((item) => {
    const haystack = fold(`${item.jobTitle} ${item.customerName}`);
    return words.every((word) => haystack.includes(word));
  });
}
