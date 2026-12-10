/** One group of a list: the day the documents were made, its heading and its cards in the order to show. */
export interface DocumentGroup<T> {
  /** The created date, `yyyy-MM-dd`. */
  readonly key: string;
  /** "Today", "Yesterday", else "Wed, Nov 25" (with the year when it is not this year). */
  readonly title: string;
  readonly items: readonly T[];
}

/**
 * The groups of a list (Estimates or Invoices) by the created date, counted from `today`, newest first (Design Note
 * 5.5-T2, decision 2). A stub until the build: no groups.
 */
export function groupDocuments<T extends { readonly createdOn: string }>(
  items: readonly T[],
  today: string,
): DocumentGroup<T>[] {
  void items;
  void today;
  return [];
}

/**
 * The documents whose Job title and Customer's name together contain every word of `text`. A stub until the build:
 * nothing is found.
 */
export function searchDocuments<
  T extends { readonly jobTitle: string; readonly customerName: string },
>(items: readonly T[], text: string): T[] {
  void items;
  void text;
  return [];
}
