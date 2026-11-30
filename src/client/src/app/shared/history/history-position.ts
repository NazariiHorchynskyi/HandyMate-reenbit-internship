/** The key of the position in `history.state`, next to the router's own fields (`navigationId`). */
export const HISTORY_POSITION_KEY = 'appHistoryPosition';

/**
 * The key of the navigation `state` (`NavigationExtras.state`) that marks a navigation with `replaceUrl` over the
 * history entry of a sheet (`OverlayHistory`): the sheet's entry was added with no router navigation, so the screen
 * that replaces it is a new entry for `AppHistoryService`, not the screen under the sheet (Design Note 3.6-T2).
 */
export const OVERLAY_REPLACED_KEY = 'appOverlayReplaced';

/** The position `AppHistoryService` keeps in `history.state`; `undefined` when there is none. */
export function positionOf(state: unknown): number | undefined {
  const position =
    typeof state === 'object' && state !== null
      ? (state as Record<string, unknown>)[HISTORY_POSITION_KEY]
      : undefined;
  return typeof position === 'number' ? position : undefined;
}
