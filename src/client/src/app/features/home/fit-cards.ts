import { InjectionToken } from '@angular/core';

/**
 * How many whole Home Visit cards fit in `availableHeight` px (Design Note 3.8-T2 build, decision 5): the cards from
 * the first, `gap` px apart, while their heights and the gaps between them add up to no more than the space. A card
 * that fits only partly is not counted, and the answer is never fewer than 1 when there is a card (at 200% text the
 * first card is shown whole and the page scrolls).
 */
export function fitCards(
  availableHeight: number,
  cardHeights: readonly number[],
  gap: number,
): number {
  let used = 0;
  let count = 0;
  for (const height of cardHeights) {
    const next = used + (count > 0 ? gap : 0) + height;
    if (next > availableHeight) {
      break;
    }
    used = next;
    count++;
  }
  return Math.max(count, Math.min(1, cardHeights.length));
}

/** `fitCards` for the Home page, so a page test can give its own count (jsdom has no layout). */
export const FIT_CARDS = new InjectionToken<typeof fitCards>('FIT_CARDS', {
  providedIn: 'root',
  factory: () => fitCards,
});
