/** Stub (6.7-T2 tests first): which tab Notifications was opened from, and the state See all opens with. */

export const NOTIFICATIONS_FROM_KEY = 'notificationsFrom';

export interface NotificationsTab {
  readonly path: string;
  readonly label: string;
}

// Stub (6.7-T2 tests first): the tab is not used yet.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function notificationsStateOf(_tab: string): Record<string, string> {
  return {};
}

// Stub (6.7-T2 tests first): the state is not used yet.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function notificationsTabOf(_state: unknown): NotificationsTab {
  return { path: '', label: '' };
}

export const FROM_NOTIFICATIONS_STATE = { from: 'notifications' } as const;

// Stub (6.7-T2 tests first): the state is not used yet.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function isFromNotifications(_state: unknown): boolean {
  return false;
}
