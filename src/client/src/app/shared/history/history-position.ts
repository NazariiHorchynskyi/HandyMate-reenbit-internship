/** The key of the position in `history.state`, next to the router's own fields (`navigationId`). */
export const HISTORY_POSITION_KEY = 'appHistoryPosition';

/** The position `AppHistoryService` keeps in `history.state`; `undefined` when there is none. */
export function positionOf(state: unknown): number | undefined {
  const position =
    typeof state === 'object' && state !== null
      ? (state as Record<string, unknown>)[HISTORY_POSITION_KEY]
      : undefined;
  return typeof position === 'number' ? position : undefined;
}
