import { fitCards } from './fit-cards';

/*
 * `fitCards` (Design Note 3.8-T2 tests, section 4.1): how many whole Home Visit cards fit in the free height between
 * the heading and See all jobs, from the first card, `gap` px apart. Red by design until the build: the stub throws.
 */

describe('fitCards', () => {
  it.each([
    [400, [100, 100, 100], 8],
    [316, [100, 100, 100], 8],
  ])(
    'counts every card when all of them fit in %s px, to the last pixel too',
    (height, cards, gap) => {
      expect(fitCards(height, cards, gap)).toBe(3);
    },
  );

  it('leaves out the next card when it fits only partly', () => {
    expect(fitCards(300, [100, 100, 100], 8)).toBe(2);
  });

  it('still answers 1 when the first card alone is taller than the space', () => {
    expect(fitCards(50, [120, 80], 8)).toBe(1);
  });
});
