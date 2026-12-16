/**
 * Which tab the Notifications screen was opened from (Design Note 6.7-T2, section 2, steps 3 and 4). The bell passes the
 * tab in the router state, `{ notificationsFrom: 'jobs' }`; the screen words its back ("‹ Jobs") and marks that tab in
 * the bar from it. A reload or a typed URL has no state (or an unknown one), and the screen is then "‹ Home" with Home
 * marked.
 */

/** The key of the tab Notifications was opened from, in the router state (`history.state`). */
export const NOTIFICATIONS_FROM_KEY = 'notificationsFrom';

/** The tab a Notifications screen returns to: its path (`home`) and its label in the tab bar (`Home`). */
export interface NotificationsTab {
  readonly path: string;
  readonly label: string;
}

/** The four tab screens that show the bell (Story 6.7). */
const TABS: Readonly<Record<string, NotificationsTab>> = {
  home: { path: 'home', label: 'Home' },
  jobs: { path: 'jobs', label: 'Jobs' },
  customers: { path: 'customers', label: 'Customers' },
  more: { path: 'more', label: 'More' },
};

const DEFAULT_TAB = TABS['home'];

/** The router state that tells Notifications which tab it was opened from: what `notificationsTabOf` reads. */
export function notificationsStateOf(tab: string): Record<string, string> {
  return { [NOTIFICATIONS_FROM_KEY]: tab };
}

/** The tab in a router state, or Home when there is no state, or it names no tab of the bell. */
export function notificationsTabOf(state: unknown): NotificationsTab {
  if (typeof state !== 'object' || state === null) {
    return DEFAULT_TAB;
  }
  const from = (state as Record<string, unknown>)[NOTIFICATIONS_FROM_KEY];
  return typeof from === 'string' && Object.hasOwn(TABS, from) ? TABS[from] : DEFAULT_TAB;
}

/**
 * The router state of the screen "See all estimates & invoices" opens from Notifications: it knows it came from
 * Notifications, so its back is "‹ More" to `/more`, never back through the history to a Notifications entry that is
 * no longer there.
 */
export const FROM_NOTIFICATIONS_STATE = { from: 'notifications' } as const;

/** Whether a router state says the screen was opened from Notifications. */
export function isFromNotifications(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as Record<string, unknown>)['from'] === FROM_NOTIFICATIONS_STATE.from
  );
}
