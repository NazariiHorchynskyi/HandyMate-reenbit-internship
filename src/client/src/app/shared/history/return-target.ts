/**
 * Where a screen opened from another feature returns to, with the word of its worded back (Design Note 4.3-T2 tests,
 * decision 4): the new Estimate form opens Tax & Time zone with `{ label: 'Estimate', url }`, and the settings page
 * shows "‹ Estimate". Passed in the router state under `RETURN_TARGET_KEY`, so it lasts for that one navigation.
 */
export interface ReturnTarget {
  readonly label: string;
  readonly url: string;
}

/** The key of the return target in the router state (`history.state`). */
export const RETURN_TARGET_KEY = 'returnTarget';

/**
 * The return target in a router state, or `null` when there is none or it is not one.
 *
 * Stub until the build (4.3-T2, step 3).
 */
export function returnTargetOf(state: unknown): ReturnTarget | null {
  void state;
  return null;
}
