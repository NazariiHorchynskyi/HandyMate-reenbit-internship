import { InjectionToken } from '@angular/core';

/**
 * How many whole Home Visit cards fit in `availableHeight` px (Design Note 3.8-T2 tests, section 4): the cards from the
 * first, `gap` px apart; a card that fits only partly is not counted, and the answer is never fewer than 1.
 *
 * A stub until the build (3.8-T2, step 3): it throws, so its tests fail.
 */
export function fitCards(
  availableHeight: number,
  cardHeights: readonly number[],
  gap: number,
): number {
  throw new Error(
    `fitCards is not built yet (3.8-T2): ${availableHeight}, ${cardHeights.length} cards, gap ${gap}`,
  );
}

/** `fitCards` for the Home page, so a page test can give its own count (jsdom has no layout). */
export const FIT_CARDS = new InjectionToken<typeof fitCards>('FIT_CARDS', {
  providedIn: 'root',
  factory: () => fitCards,
});
