import { EstimateListItemResponse } from '../../api/generated/api-client';
import { CounterNoun } from '../../shared/customers/customer-search';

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
 *
 * Stub (Design Note 4.13-T2, section 4.2): the build fills it in.
 */
export function groupEstimates(
  items: readonly EstimateListItemResponse[],
  today: string,
): EstimateGroup[] {
  void items;
  void today;
  return [];
}

/**
 * The Estimates whose Job title and Customer's name together contain every word of `text`.
 *
 * Stub (Design Note 4.13-T2, section 4.2): the build fills it in.
 */
export function searchEstimates(
  items: readonly EstimateListItemResponse[],
  text: string,
): EstimateListItemResponse[] {
  void items;
  void text;
  return [];
}
