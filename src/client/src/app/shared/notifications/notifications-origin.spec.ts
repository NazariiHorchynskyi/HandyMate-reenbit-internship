import {
  FROM_NOTIFICATIONS_STATE,
  NOTIFICATIONS_FROM_KEY,
  isFromNotifications,
  notificationsStateOf,
  notificationsTabOf,
} from './notifications-origin';

describe('the tab Notifications was opened from', () => {
  it.each([
    ['home', 'Home'],
    ['jobs', 'Jobs'],
    ['customers', 'Customers'],
    ['more', 'More'],
  ])('keeps %s in the router state and reads it back as "%s"', (path, label) => {
    const state = notificationsStateOf(path);

    expect(state).toEqual({ [NOTIFICATIONS_FROM_KEY]: path });
    expect(notificationsTabOf(state)).toEqual({ path, label });
  });

  it('is "‹ Home" with Home active when there is no state, or an unknown one', () => {
    const home = { path: 'home', label: 'Home' };

    expect(notificationsTabOf(undefined)).toEqual(home);
    expect(notificationsTabOf(null)).toEqual(home);
    expect(notificationsTabOf('jobs')).toEqual(home);
    expect(notificationsTabOf({})).toEqual(home);
    expect(notificationsTabOf({ [NOTIFICATIONS_FROM_KEY]: 'calendar' })).toEqual(home);
    expect(notificationsTabOf({ [NOTIFICATIONS_FROM_KEY]: 7 })).toEqual(home);
  });

  it('falls back to Home for a tab it does not know when the state is made', () => {
    expect(notificationsTabOf(notificationsStateOf('notifications'))).toEqual({
      path: 'home',
      label: 'Home',
    });
  });
});

describe('the state of the screens Notifications opens', () => {
  it('says { from: "notifications" }, and is read back as such', () => {
    expect(FROM_NOTIFICATIONS_STATE).toEqual({ from: 'notifications' });
    expect(isFromNotifications(FROM_NOTIFICATIONS_STATE)).toBe(true);
    expect(isFromNotifications({ from: 'notifications', navigationId: 4 })).toBe(true);
  });

  it('is not read from anything else', () => {
    expect(isFromNotifications(undefined)).toBe(false);
    expect(isFromNotifications(null)).toBe(false);
    expect(isFromNotifications('notifications')).toBe(false);
    expect(isFromNotifications({})).toBe(false);
    expect(isFromNotifications({ from: 'home' })).toBe(false);
  });
});
