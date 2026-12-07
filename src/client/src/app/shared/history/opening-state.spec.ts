import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { openingStateOf } from './opening-state';

/* The state a screen opens with: its own navigation's for a tap, the browser entry's for Back, Forward and reload. */
describe('openingStateOf', () => {
  const location = { getState: () => ({ entry: true }) } as unknown as Location;
  const router = (navigation: unknown, navigated: boolean) =>
    ({ currentNavigation: () => navigation, navigated }) as unknown as Router;

  it('takes the navigation state for an in-app tap', () => {
    const state = { from: 'home' };

    expect(
      openingStateOf(router({ trigger: 'imperative', extras: { state } }, true), location),
    ).toBe(state);
  });

  it('does not read the browser entry for a tap with no state', () => {
    expect(
      openingStateOf(router({ trigger: 'imperative', extras: {} }, true), location),
    ).toBeUndefined();
  });

  it('reads the browser entry for a reload or the first navigation', () => {
    expect(openingStateOf(router({ trigger: 'imperative', extras: {} }, false), location)).toEqual({
      entry: true,
    });
  });

  it('reads the browser entry for Back or Forward, and when there is no navigation', () => {
    expect(openingStateOf(router({ trigger: 'popstate', extras: {} }, true), location)).toEqual({
      entry: true,
    });
    expect(openingStateOf(router(null, true), location)).toEqual({ entry: true });
  });
});
