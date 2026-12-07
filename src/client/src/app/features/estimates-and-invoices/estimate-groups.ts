import { EstimateListItemResponse } from '../../api/generated/api-client';
import { CounterNoun } from '../../shared/customers/customer-search';
import { formatVisitDay } from '../../shared/formatting/date';
import { fold } from '../../shared/formatting/fold';

/** The counter's words: "6 estimates", "1 estimate found" (Story 4.13). */
export const ESTIMATE_NOUN: CounterNoun = { one: 'estimate', many: 'estimates' };

/** One group of the Estimates tab: the day the Estimates were made, its heading and its cards in the order to show. */
export interface EstimateGroup {
  /** The created date, `yyyy-MM-dd`. */
  readonly key: string;
  /** "Today", "Yesterday", else "Wed, Nov 25" (with the year when it is not this year). */
  readonly title: string;
  readonly estimates: readonly EstimateListItemResponse[];
}

/**
 * The groups of the Estimates tab by the created date, counted from `today` (the Provider's date), newest first.
 * Inside a day the cards keep the order they came in (the server's: number, newest first).
 */
export function groupEstimates(
  items: readonly EstimateListItemResponse[],
  today: string,
): EstimateGroup[] {
  const byDay = new Map<string, EstimateListItemResponse[]>();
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
    .map(([key, estimates]) => ({ key, title: formatVisitDay(key, today), estimates }));
}

/**
 * The Estimates whose Job title and Customer's name together contain every word of `text` (any order, case and
 * accents ignored); the number, the address, the status and the total are not searched. An empty text keeps them all.
 */
export function searchEstimates(
  items: readonly EstimateListItemResponse[],
  text: string,
): EstimateListItemResponse[] {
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
