import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  NotificationResponse,
  NotificationsResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { headerBack } from '../../../layout/provider-shell/screen-header/screen-header.testing';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { NotificationDotService } from '../../../shared/notifications/notification-dot.service';
import { notificationsStateOf } from '../../../shared/notifications/notifications-origin';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  notificationCreated,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { accessibleName, text } from '../../../shared/testing/dom.testing';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { Icon } from '../../../shared/ui/icon/icon';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import {
  NOTIFICATIONS_TODAY,
  NOTIFICATIONS_ZONE,
  cardText,
  layoutNotifications,
  notification,
} from '../notifications.testing';
import { NotificationsService } from '../notifications.service';
import { NotificationsPage } from './notifications-page';

/*
 * The Notifications screen (Design Note 6.7-T2, section 2, steps 3 to 8; `layouts/notifications/`), with the real screen
 * header. The server is stubbed at `NotificationsService.read` (the one `POST /api/notifications`), the bell's dot at a
 * `NotificationDotService` stub, the Provider's zone at a `CurrentUserService` stub, and "now" is Mon, 11/23/2026
 * (`VISIT_NOW`). Found by role, accessible name and visible text, never by class.
 */

const SEE_ALL = 'See all estimates & invoices';
const EMPTY_TITLE = 'No new notifications.';
const EMPTY_TEXT = "We'll tell you when a customer replies or pays.";
const ERROR_TITLE = "Couldn't load.";
const ERROR_TEXT = 'Check your signal and try again.';

const TABS = {
  home: { label: 'Home', icon: 'home', order: 1 },
  jobs: { label: 'Jobs', icon: 'jobs', order: 2 },
  customers: { label: 'Customers', icon: 'customers', order: 4 },
  more: { label: 'More', icon: 'more', order: 5 },
};

/** Stands in for `ProviderShell`: the real header over the routed screen, and the shell's history service. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [AppHistoryService, { provide: APP_HISTORY, useExisting: AppHistoryService }],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

@Component({
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

function answer(items: readonly NotificationResponse[]): Observable<NotificationsResponse> {
  return of({ notifications: [...items] });
}

function offline(): Observable<never> {
  return throwError(() => new SwaggerException('x', 0, '', {}, null));
}

describe('NotificationsPage', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let read: ReturnType<typeof vi.fn<() => Observable<NotificationsResponse>>>;
  let clear: ReturnType<typeof vi.fn<() => void>>;
  /** What `VISIT_NOW` answers; a test moves it to cross midnight. */
  let now: { date: string; time: string };
  /** The shell's live updates (Design Note live updates T2), as a stand-in the specs drive. */
  let realtime: RealtimeStub;

  beforeEach(async () => {
    vi.useFakeTimers();
    realtime = realtimeStub(true);
    now = { date: NOTIFICATIONS_TODAY, time: '09:00' };
    read = vi.fn(() => answer(layoutNotifications()));
    clear = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              { path: 'home', title: 'Home', data: { tab: TABS.home }, component: Other },
              { path: 'jobs', title: 'Jobs', data: { tab: TABS.jobs }, component: Other },
              {
                path: 'customers',
                title: 'Customers',
                data: { tab: TABS.customers },
                component: Other,
              },
              {
                path: 'more',
                data: { tab: TABS.more },
                children: [
                  { path: '', title: 'More', component: Other },
                  {
                    path: 'estimates-and-invoices',
                    title: 'Estimates & Invoices',
                    component: Other,
                  },
                ],
              },
              { path: 'notifications', title: 'Notifications', component: NotificationsPage },
            ],
          },
        ]),
        { provide: NotificationsService, useValue: { read } },
        // The shell provides the real one, which has its own tests.
        { provide: NotificationDotService, useValue: { hasNew: signal(false), clear } },
        { provide: RealtimeService, useValue: realtime },
        {
          provide: CurrentUserService,
          useValue: { timeZoneId: signal<string | null>(NOTIFICATIONS_ZONE) },
        },
      ],
    });
    // Added after the page's own `provideVisitNow()`, so it wins there.
    TestBed.overrideComponent(NotificationsPage, {
      add: {
        providers: [{ provide: VISIT_NOW, useValue: () => now }],
      },
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => vi.useRealTimers());

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function header(): HTMLElement {
    return root().querySelector<HTMLElement>('app-screen-header')!;
  }

  function page(): HTMLElement {
    return root().querySelector<HTMLElement>('app-notifications-page') ?? root();
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function wait(ms = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  }

  /** Opens Notifications as the bell on `from` does: from that screen, with the tab in the router state. */
  async function openFrom(from: keyof typeof TABS): Promise<void> {
    await harness.navigateByUrl(`/${from}`);
    await TestBed.inject(Router).navigateByUrl('/notifications', {
      state: notificationsStateOf(from),
    });
    await wait();
  }

  /** Opens Notifications with no state: a reload or a typed URL. */
  async function openCold(state?: unknown): Promise<void> {
    await TestBed.inject(Router).navigateByUrl('/notifications', state ? { state } : {});
    await wait();
  }

  function named(scope: ParentNode | null, name: string): HTMLElement | null {
    return (
      [...(scope?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  function cards(): HTMLElement[] {
    return [...page().querySelectorAll<HTMLElement>('app-notification-card')];
  }

  /** The names of the `app-icon`s inside `scope`, in order. */
  function iconsIn(scope: HTMLElement): string[] {
    return harness.fixture.debugElement
      .queryAll(By.directive(Icon))
      .filter((icon) => scope.contains(icon.nativeElement as Node))
      .map((icon) => (icon.componentInstance as Icon).name());
  }

  function seeAll(): HTMLElement | null {
    return named(root().querySelector('app-sticky-action-bar'), SEE_ALL);
  }

  function tryAgain(): HTMLElement | null {
    return named(page(), 'Try again');
  }

  describe('the header', () => {
    it.each([
      ['home', 'Home'],
      ['jobs', 'Jobs'],
      ['customers', 'Customers'],
      ['more', 'More'],
    ] as const)(
      'opened from %s: "‹ %s", the title "Notifications", that tab active, no bell',
      async (from, label) => {
        await openFrom(from);

        expect(TestBed.inject(Title).getTitle()).toBe('Notifications');
        expect(text(header().querySelector('h1')!)).toBe('Notifications');
        expect(headerBack(root(), label), `‹ ${label}`).not.toBeNull();
        expect(
          header().querySelector(`button[aria-label="Back to ${label}"]`),
          'the worded back',
        ).not.toBeNull();
        const service = TestBed.inject(ScreenHeaderService);
        expect(service.activeTab()).toBe(from);
        expect(service.back()).toMatchObject({ label, url: `/${from}` });
        expect(named(header(), 'Notifications')).toBeNull();
        expect(header().querySelector('button.bell')).toBeNull();
      },
    );

    it('opened with no state (a reload, a typed URL): "‹ Home" to /home, Home active', async () => {
      await openCold();

      expect(headerBack(root(), 'Home')).not.toBeNull();
      const service = TestBed.inject(ScreenHeaderService);
      expect(service.activeTab()).toBe('home');
      expect(service.back()).toMatchObject({ label: 'Home', url: '/home' });
      expect(header().querySelector('button.bell')).toBeNull();
    });

    it('treats a state it does not know as no state', async () => {
      await openCold({ notificationsFrom: 'calendar' });

      expect(TestBed.inject(ScreenHeaderService).back()).toMatchObject({
        label: 'Home',
        url: '/home',
      });
      expect(TestBed.inject(ScreenHeaderService).activeTab()).toBe('home');
    });

    it('‹ Jobs goes back in the browser history to Jobs', async () => {
      await openFrom('jobs');
      const historyBack = vi.spyOn(location, 'back');

      headerBack(root(), 'Jobs')!.click();
      await wait();

      expect(historyBack).toHaveBeenCalledOnce();
      expect(url()).toBe('/jobs');
    });

    it('‹ Home of a cold start opens /home in place of the Notifications entry', async () => {
      await openCold();
      const historyBack = vi.spyOn(location, 'back');

      headerBack(root(), 'Home')!.click();
      await wait();

      expect(historyBack).not.toHaveBeenCalled();
      expect(url()).toBe('/home');
      expect(location.urlChanges.at(-1)).toBe('replace: /home');
    });

    it('gives the header back on leaving: no back of its own, no active tab, the bell allowed again', async () => {
      await openFrom('jobs');

      await harness.navigateByUrl('/customers');
      await wait();

      const service = TestBed.inject(ScreenHeaderService);
      expect(service.back()).toBeNull();
      expect(service.activeTab()).toBeNull();
      expect(service.bell()).toBe(true);
      expect(text(header().querySelector('h1')!)).toBe('Customers');
    });
  });

  describe('the one call', () => {
    it('sends POST /api/notifications once when the page opens', async () => {
      await openFrom('home');

      expect(read).toHaveBeenCalledTimes(1);
    });

    it('sends nothing more for redraws, time passing or a new navigation to the same screen state', async () => {
      await openFrom('home');

      harness.detectChanges();
      await wait(10 * 60_000);
      harness.detectChanges();
      await TestBed.inject(Router).navigateByUrl('/notifications', {
        state: notificationsStateOf('home'),
      });
      await wait();

      expect(read).toHaveBeenCalledTimes(1);
    });

    it('does not send it before the page is opened: opening another screen first reads nothing', async () => {
      await harness.navigateByUrl('/home');
      await wait();

      expect(read).not.toHaveBeenCalled();
    });

    it('turns the bell dot off once, after the answer, empty or not', async () => {
      await openFrom('home');

      expect(clear).toHaveBeenCalledTimes(1);
    });

    it('turns the bell dot off after an empty answer too', async () => {
      read.mockReturnValue(answer([]));
      await openFrom('home');

      expect(clear).toHaveBeenCalledTimes(1);
    });

    it('does not turn the bell dot off before the answer, nor when the read fails', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('home');
      expect(clear).not.toHaveBeenCalled();

      pending.error(new SwaggerException('x', 0, '', {}, null));
      await wait();

      expect(clear).not.toHaveBeenCalled();
    });

    // Added in the 6.7-T2 PR review: the server marks the rows read whether or not the page is still there.
    it('turns the bell dot off when the answer comes after the page was left, and shows nothing', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('jobs');

      await harness.navigateByUrl('/customers');
      await wait();
      expect(page().querySelector('app-notifications-page')).toBeNull();
      expect(clear).not.toHaveBeenCalled();

      pending.next({ notifications: layoutNotifications() });
      pending.complete();
      await wait();

      expect(clear).toHaveBeenCalledTimes(1);
      expect(url()).toBe('/customers');
      expect(cards()).toHaveLength(0);
    });

    it('does not turn the bell dot off when the read fails after the page was left', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('jobs');

      await harness.navigateByUrl('/customers');
      await wait();
      pending.error(new SwaggerException('x', 0, '', {}, null));
      await wait();

      expect(clear).not.toHaveBeenCalled();
    });
  });

  describe('the list', () => {
    it('shows the four cards of the layout, newest first, with the sentences, Jobs, comments and times', async () => {
      await openFrom('home');

      expect(cards()).toHaveLength(4);
      const shown = cards().map(cardText);
      expect(shown[0]).toMatch(
        /^Dana Pryor rejected invoice I-0004 · \$187\.43 Replace the kitchen faucet “Can you do \$170 instead\?.*” Today, 9:14 AM$/,
      );
      expect(shown[1]).toBe(
        'Marcus Bell paid invoice I-0003 · $96.24 Flush the water heater Yesterday, 6:40 PM',
      );
      expect(shown[2]).toMatch(
        /^Hollis Grant rejected estimate E-0005 · \$141\.65 Look at the AC unit and give a price “Can you do \$120\?.*” Yesterday, 2:05 PM$/,
      );
      expect(shown[3]).toBe(
        'Rosa Peña approved estimate E-0004 · $64.00 Change the filters 11/21/2026, 9:14 AM',
      );
    });

    it('keeps the order the server sent', async () => {
      const [first, second, third, fourth] = layoutNotifications();
      read.mockReturnValue(answer([fourth, second, first, third]));
      await openFrom('home');

      expect(cards().map((card) => /[EI]-\d{4}/.exec(cardText(card))?.[0])).toEqual([
        'E-0004',
        'I-0003',
        'I-0004',
        'E-0005',
      ]);
    });

    // Added in the 6.7-T2 PR review: a screen left open overnight.
    it('moves "Today" to "Yesterday" at midnight, with no new call', async () => {
      now = { date: NOTIFICATIONS_TODAY, time: '23:58' };
      await openFrom('home');
      expect(cardText(cards()[0])).toMatch(/Today, 9:14 AM$/);

      now = { date: '2026-11-23', time: '23:59' };
      await wait(2 * 60_000 - 1);
      expect(cardText(cards()[0])).toMatch(/Today, 9:14 AM$/);

      now = { date: '2026-11-24', time: '00:00' };
      await wait(60_000);

      expect(cardText(cards()[0])).toMatch(/Yesterday, 9:14 AM$/);
      expect(cardText(cards()[1])).not.toContain('Yesterday');
      expect(read).toHaveBeenCalledTimes(1);
    });

    it('reads "now" again at least every hour, so a date changed meanwhile shows', async () => {
      await openFrom('home');
      expect(cardText(cards()[0])).toMatch(/Today, 9:14 AM$/);

      now = { date: '2026-11-24', time: '09:30' };
      await wait(60 * 60_000);

      expect(cardText(cards()[0])).toMatch(/Yesterday, 9:14 AM$/);
    });

    it('makes no card a link or a button', async () => {
      await openFrom('home');

      expect(
        page().querySelectorAll('app-notification-card a, app-notification-card button'),
      ).toHaveLength(0);
    });

    it('shows neither the empty state nor the error with cards on the screen', async () => {
      await openFrom('home');

      expect(text(page())).not.toContain(EMPTY_TITLE);
      expect(text(page())).not.toContain(ERROR_TITLE);
      expect(tryAgain()).toBeNull();
    });

    it('shows no bell, so no dot or number: the bell is not on this screen', async () => {
      await openFrom('home');

      expect(header().querySelector('button.bell')).toBeNull();
      expect(iconsIn(header())).not.toContain('bell');
    });
  });

  describe('loading', () => {
    it('shows nothing for 300 ms, then the skeleton, and the card list when the answer is there', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('jobs');

      expect(cards()).toHaveLength(0);
      expect(page().querySelector('[aria-busy="true"]'), 'busy').not.toBeNull();
      expect(page().querySelectorAll('app-skeleton')).toHaveLength(0);

      await wait(SKELETON_DELAY_MS);
      expect(page().querySelectorAll('app-skeleton').length).toBeGreaterThan(0);
      expect(text(page())).not.toContain(EMPTY_TITLE);
      expect(text(page())).not.toContain(ERROR_TITLE);

      pending.next({ notifications: layoutNotifications() });
      pending.complete();
      await wait();

      expect(page().querySelectorAll('app-skeleton')).toHaveLength(0);
      expect(cards()).toHaveLength(4);
      expect(read).toHaveBeenCalledTimes(1);
    });
  });

  // Added in the 6.7-T2 build review: a screen reader hears that the list has loaded, as on the other list screens.
  describe('the status for a screen reader', () => {
    function status(): HTMLElement | null {
      return page().querySelector<HTMLElement>('[role="status"]');
    }

    it('says nothing while loading, then how many cards came, in the same region', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('home');
      const region = status();
      expect(region, 'the status region').not.toBeNull();
      expect(text(region!)).toBe('');

      pending.next({ notifications: layoutNotifications() });
      pending.complete();
      await wait();

      expect(status()).toBe(region);
      expect(text(region!)).toBe('4 new notifications');
      expect(
        page().querySelector('ul[aria-label="Notifications"]'),
        'the named list',
      ).not.toBeNull();
    });

    it('says "1 new notification" for one card', async () => {
      read.mockReturnValue(answer(layoutNotifications().slice(0, 1)));
      await openFrom('home');

      expect(text(status()!)).toBe('1 new notification');
    });

    // Changed in the 6.7-T2 PR review: the empty state's title says "No new notifications.", so it is not said twice.
    it('says "0 new notifications" for none, not the empty state\'s own title again', async () => {
      read.mockReturnValue(answer([]));
      await openFrom('home');
      expect(text(status()!)).toBe('0 new notifications');
      expect(text(page()).split(EMPTY_TITLE)).toHaveLength(2);
    });

    it('says nothing after a failed read', async () => {
      read.mockReturnValue(offline());
      await openFrom('home');
      expect(text(status()!)).toBe('');
    });
  });

  describe('none', () => {
    beforeEach(() => {
      read.mockReturnValue(answer([]));
    });

    it('shows the bell icon, "No new notifications." and the line under it', async () => {
      await openFrom('home');

      expect(cards()).toHaveLength(0);
      const body = text(page());
      expect(body).toContain(EMPTY_TITLE);
      expect(body).toContain(EMPTY_TEXT);
      expect(iconsIn(page())).toEqual(['bell']);
      expect(tryAgain()).toBeNull();
    });
  });

  describe('a failed read', () => {
    beforeEach(() => {
      read.mockReturnValue(offline());
    });

    it('shows the centred error, with Try again, and no cards and no empty state', async () => {
      await openFrom('home');

      const body = text(page());
      expect(body).toContain(ERROR_TITLE);
      expect(body).toContain(ERROR_TEXT);
      expect(tryAgain()).not.toBeNull();
      expect(page().querySelector('app-load-error')).not.toBeNull();
      expect(cards()).toHaveLength(0);
      expect(body).not.toContain(EMPTY_TITLE);
      expect(clear).not.toHaveBeenCalled();
    });

    it('Try again sends one more POST, and shows the list when it answers', async () => {
      await openFrom('home');
      expect(read).toHaveBeenCalledTimes(1);

      read.mockReturnValue(answer(layoutNotifications()));
      tryAgain()!.click();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(4);
      expect(tryAgain()).toBeNull();
      expect(clear).toHaveBeenCalledTimes(1);
    });

    it('Try again that fails again shows the error again, with no dot cleared', async () => {
      await openFrom('home');

      tryAgain()!.click();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(text(page())).toContain(ERROR_TITLE);
      expect(tryAgain()).not.toBeNull();
      expect(clear).not.toHaveBeenCalled();
    });

    it('shows the loading state while Try again waits, and sends only one POST for it', async () => {
      await openFrom('home');
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);

      tryAgain()!.click();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(text(page())).not.toContain(ERROR_TITLE);
      expect(page().querySelector('[aria-busy="true"]')).not.toBeNull();
    });
  });

  describe('live updates (Design Note live updates T2, decision E2)', () => {
    /** Two cards on the screen, as the matrix's "loaded with 2 cards". */
    const TWO = () => layoutNotifications().slice(2);
    const NEW_CARD = notification({ id: 'n-9', documentNumber: 'I-0009', customerName: 'Ann Lee' });

    function status(): string {
      return text(page().querySelector<HTMLElement>('[role="status"]')!);
    }

    async function event(id = 'e-1'): Promise<void> {
      realtime.notifications$.next(notificationCreated({ notificationId: id }));
      await wait();
    }

    beforeEach(() => {
      read.mockReturnValue(answer(TWO()));
    });

    it('an event sends one more POST and puts the new cards on top, with no skeleton', async () => {
      await openFrom('home');
      expect(cards()).toHaveLength(2);
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);

      await event();
      await wait(SKELETON_DELAY_MS);

      expect(read).toHaveBeenCalledTimes(2);
      expect(page().querySelector('[aria-busy="true"]'), 'no skeleton').toBeNull();
      expect(cards()).toHaveLength(2);

      pending.next({ notifications: [NEW_CARD] });
      pending.complete();
      await wait();

      expect(cards()).toHaveLength(3);
      expect(cardText(cards()[0])).toContain('I-0009');
      expect(clear).toHaveBeenCalledTimes(2);
      expect(status()).toBe('3 new notifications');
    });

    it('skips a card it already shows', async () => {
      await openFrom('home');
      read.mockReturnValue(answer([NEW_CARD, ...TWO()]));

      await event();

      expect(cards().map((card) => cardText(card))).toHaveLength(3);
      expect(cardText(cards()[0])).toContain('I-0009');
    });

    it('ignores a failed POST of an event: the cards stay, no error, the dot not cleared', async () => {
      await openFrom('home');
      read.mockReturnValue(offline());

      await event();

      expect(read).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(2);
      expect(tryAgain()).toBeNull();
      expect(clear).toHaveBeenCalledTimes(1);
      expect(status()).toBe('2 new notifications');
    });

    it('sends exactly one follow-up POST for events during a call', async () => {
      await openFrom('home');
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await event('e-1');
      read.mockReturnValue(answer([NEW_CARD]));

      await event('e-2');
      await event('e-3');
      expect(read).toHaveBeenCalledTimes(2);

      pending.next({ notifications: [] });
      pending.complete();
      await wait();

      expect(read).toHaveBeenCalledTimes(3);
      expect(cards()).toHaveLength(3);
    });

    it('an event while the page loads sends its POST after the first answer', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('home');

      await event();
      expect(read).toHaveBeenCalledTimes(1);
      read.mockReturnValue(answer([NEW_CARD]));

      pending.next({ notifications: TWO() });
      pending.complete();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(3);
    });

    it('an event after a failed read sends nothing: Try again is the way', async () => {
      read.mockReturnValue(offline());
      await openFrom('home');

      await event();

      expect(read).toHaveBeenCalledTimes(1);
      expect(tryAgain()).not.toBeNull();
    });

    it('a reconnect while loaded sends one more POST', async () => {
      await openFrom('home');
      read.mockReturnValue(answer([NEW_CARD]));

      realtime.catchUp$.next();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(3);
    });

    it('an event while the app is hidden sends its POST only when the app is visible again', async () => {
      await openFrom('home');
      read.mockReturnValue(answer([NEW_CARD]));
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      try {
        await event('e-1');
        await event('e-2');
        expect(read, 'nobody looks: nothing is marked read').toHaveBeenCalledTimes(1);

        visibility.mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        await wait();
        expect(read).toHaveBeenCalledTimes(2);
        expect(cards()).toHaveLength(3);

        document.dispatchEvent(new Event('visibilitychange'));
        await wait();
        expect(read, 'once').toHaveBeenCalledTimes(2);
      } finally {
        visibility.mockRestore();
      }
    });

    it('keeps the focus on See all while a quiet call is on its way', async () => {
      await openFrom('home');
      read.mockReturnValue(new Subject<NotificationsResponse>());
      seeAll()!.focus();

      await event();

      expect(seeAll()!.getAttribute('tabindex')).toBe('0');
      expect(seeAll()!.getAttribute('role')).toBe('link');
      expect(document.activeElement).toBe(seeAll());
    });

    it("makes See all inactive while the event's POST is on its way", async () => {
      await openFrom('home');
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);

      await event();

      expect(seeAll()!.getAttribute('aria-disabled')).toBe('true');
      expect(seeAll()!.getAttribute('href')).toBeNull();

      pending.next({ notifications: [] });
      pending.complete();
      await wait();

      expect(seeAll()!.getAttribute('aria-disabled')).toBeNull();
    });

    it('sends nothing for an event after the page was left', async () => {
      await openFrom('home');
      await harness.navigateByUrl('/jobs');
      await wait();

      await event();

      expect(read).toHaveBeenCalledTimes(1);
    });
  });

  describe('See all estimates & invoices', () => {
    it.each([
      ['a list', () => answer(layoutNotifications())],
      ['no notifications', () => answer([])],
      ['a failed read', () => offline()],
    ] as const)('is pinned in the bar, a link, with %s', async (_name, result) => {
      read.mockReturnValue(result());
      await openFrom('home');

      const link = seeAll();
      expect(link, SEE_ALL).not.toBeNull();
      expect(link!.tagName).toBe('A');
      expect(link!.getAttribute('href')).toBe('/more/estimates-and-invoices');
      expect(link!.getAttribute('aria-disabled')).toBeNull();
      // The bar is the screen's last element, so it sits at the bottom.
      expect(page().lastElementChild?.tagName.toLowerCase()).toBe('app-sticky-action-bar');
    });

    // Added in the 6.7-T2 PR review: leaving while loading would mark read what the Provider never saw.
    it('is there but inactive while loading: no href, aria-disabled, a tap stays; it works once the answer is there', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('jobs');

      const link = seeAll();
      expect(link, SEE_ALL).not.toBeNull();
      expect(link!.getAttribute('href')).toBeNull();
      expect(link!.getAttribute('aria-disabled')).toBe('true');
      expect(page().lastElementChild?.tagName.toLowerCase()).toBe('app-sticky-action-bar');

      link!.click();
      await wait();
      expect(url()).toBe('/notifications');

      pending.next({ notifications: layoutNotifications() });
      pending.complete();
      await wait();

      expect(seeAll()!.getAttribute('href')).toBe('/more/estimates-and-invoices');
      expect(seeAll()!.getAttribute('aria-disabled')).toBeNull();
      seeAll()!.click();
      await wait();
      expect(url()).toBe('/more/estimates-and-invoices');
    });

    it('is inactive again while Try again waits', async () => {
      read.mockReturnValue(offline());
      await openFrom('home');
      read.mockReturnValue(new Subject<NotificationsResponse>());

      tryAgain()!.click();
      await wait();

      expect(seeAll()!.getAttribute('aria-disabled')).toBe('true');
      expect(seeAll()!.getAttribute('href')).toBeNull();
    });

    it('opens /more/estimates-and-invoices in place of the Notifications entry, with the state { from: "notifications" }', async () => {
      await openFrom('jobs');

      seeAll()!.click();
      await wait();

      expect(url()).toBe('/more/estimates-and-invoices');
      expect(location.urlChanges.at(-1)).toBe('replace: /more/estimates-and-invoices');
      expect(location.urlChanges.filter((change) => change.includes('notifications'))).toEqual([
        '/notifications',
      ]);
      expect(location.getState()).toMatchObject({ from: 'notifications' });
    });

    it('leaves the Estimates & Invoices screen below More ("‹ More", no bell), with no way back to Notifications', async () => {
      await openFrom('jobs');

      seeAll()!.click();
      await wait();

      expect(headerBack(root(), 'More'), '‹ More').not.toBeNull();
      expect(header().querySelector('button.bell')).toBeNull();
      expect(text(header().querySelector('h1')!)).toBe('Estimates & Invoices');

      // This stand-in screen has the shell's default back, through the history: the entry before is Jobs.
      headerBack(root(), 'More')!.click();
      await wait();

      expect(url()).not.toBe('/notifications');
      expect(location.urlChanges.at(-1)).not.toContain('notifications');
    });
  });
});
