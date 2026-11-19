/**
 * Lower case without the accents Unicode can split off a letter: "José" and "jose" are the same. Letters such as "ø"
 * or "ł" have no separate accent and stay as they are. Used by the Customer name search (2.3-T4) and the item search
 * and sort (2.4-T2b).
 */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
