/**
 * Lower case without the accents Unicode can split off a letter: "José" and "jose" are the same. Letters such as "ø"
 * or "ł" have no separate accent and stay as they are. Used by the Customer name search (2.3-T4), the item search
 * (2.4-T2b) and the order of names (`compareNames`).
 */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The digits to look for in phone numbers when the Provider searches: only for a text with a digit and no letter, and
 * then every digit of it, so "(555) 010" and "555-01" both give their digits and "Apt 2" gives none (`''`). Shared by
 * the Customer search (2.3-T4) and the Jobs search (3.7-T2): one rule for what counts as a phone search.
 */
export function phoneDigits(text: string): string {
  const folded = fold(text.trim());
  return /\p{L}/u.test(folded) ? '' : folded.replace(/\D/g, '');
}
