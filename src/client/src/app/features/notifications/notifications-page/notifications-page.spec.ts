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
import { accessibleName, text } from '../../../shared/testing/dom.testing';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { Icon } from '../../../shared/ui/icon/icon';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import {
  NOTIFICATIONS_TODAY,
  NOTIFICATIONS_ZONE,
  cardText,
  layoutNotifications,
} from '../notifications.testing';
import { NotificationsService } from '../notifications.service';
import { NotificationsPage } from './notifications-page';

/*
 * The Notifications screen (Design Note 6.7-T2, section 2, steps 3 to 8; `layouts/notifications/`), with the real screen
 * header. The server is stubbed at `NotificationsService`: `read` (`GET /api/notifications`) and `markRead`
 * (`POST /api/notifications/read`, BUG-057), the bell's dot at a `NotificationDotService` stub, the Provider's zone at a `CurrentUserService` stub, and "now" is Mon, 11/23/2026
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
  let markRead: ReturnType<typeof vi.fn<(ids: string[]) => Observable<void>>>;
  let refresh: ReturnType<typeof vi.fn<() => void>>;
  /** What `VISIT_NOW` answers; a test moves it to cross midnight. */
  let now: { date: string; time: string };

  beforeEach(async () => {
    vi.useFakeTimers();
    now = { date: NOTIFICATIONS_TODAY, time: '09:00' };
    read = vi.fn(() => answer(layoutNotifications()));
    markRead = vi.fn(() => of(undefined));
    refresh = vi.fn();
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
        { provide: NotificationsService, useValue: { read, markRead } },
        // The shell provides the real one, which has its own tests.
        { provide: NotificationDotService, useValue: { hasNew: signal(false), refresh } },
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

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /** The app goes to the background or comes back. */
  function setVisible(visible: boolean): void {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visible ? 'visible' : 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  }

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

  describe('the read of the list', () => {
    it('sends GET /api/notifications once when the page opens', async () => {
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
      expect(markRead).toHaveBeenCalledTimes(1);
    });

    it('does not send it before the page is opened: opening another screen first reads nothing', async () => {
      await harness.navigateByUrl('/home');
      await wait();

      expect(read).not.toHaveBeenCalled();
    });
  });

  // BUG-057: the cards become read only once they were on the screen.
  describe('marking the cards read', () => {
    it('sends the ids of exactly the cards shown, once, when they are drawn', async () => {
      const drawn: number[] = [];
      markRead.mockImplementation(() => {
        drawn.push(cards().length);
        return of(undefined);
      });
      await openFrom('home');

      expect(markRead.mock.calls).toEqual([[['n-4', 'n-3', 'n-2', 'n-1']]]);
      expect(drawn).toEqual([4]);
    });

    it('turns the bell dot off once, only after the 204, and keeps the cards', async () => {
      const pending = new Subject<void>();
      markRead.mockReturnValue(pending);
      await openFrom('home');
      expect(markRead).toHaveBeenCalledTimes(1);
      expect(refresh).not.toHaveBeenCalled();

      pending.next();
      pending.complete();
      await wait();

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(cards()).toHaveLength(4);
    });

    it('sends nothing while the list is on its way, nor when the read fails', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('home');
      expect(markRead).not.toHaveBeenCalled();

      pending.error(new SwaggerException('x', 0, '', {}, null));
      await wait();

      expect(text(page())).toContain(ERROR_TITLE);
      expect(markRead).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
    });

    it('marks nothing for an empty list, and has the dot read again', async () => {
      read.mockReturnValue(answer([]));
      await openFrom('home');

      expect(markRead).not.toHaveBeenCalled();
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('keeps the cards and the dot, with no error and no repeat, when it fails', async () => {
      markRead.mockReturnValue(offline());
      await openFrom('home');
      await wait(10 * 60_000);

      expect(markRead).toHaveBeenCalledTimes(1);
      expect(cards()).toHaveLength(4);
      expect(text(page())).not.toContain(ERROR_TITLE);
      expect(refresh).not.toHaveBeenCalled();
    });

    it('waits while the app is in the background, and sends once it is visible', async () => {
      setVisible(false);
      await openFrom('home');
      expect(cards()).toHaveLength(4);
      expect(markRead).not.toHaveBeenCalled();

      setVisible(true);
      await wait();
      setVisible(false);
      setVisible(true);
      await wait();

      expect(markRead).toHaveBeenCalledTimes(1);
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('sends nothing when the page is left while the app is still in the background', async () => {
      setVisible(false);
      await openFrom('home');
      await harness.navigateByUrl('/customers');
      await wait();

      setVisible(true);
      await wait();

      expect(markRead).not.toHaveBeenCalled();
    });

    it('sends nothing when the list arrives after the page was left', async () => {
      const pending = new Subject<NotificationsResponse>();
      read.mockReturnValue(pending);
      await openFrom('jobs');
      await harness.navigateByUrl('/customers');
      await wait();

      pending.next({ notifications: layoutNotifications() });
      pending.complete();
      await wait();

      expect(markRead).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
      expect(url()).toBe('/customers');
      expect(cards()).toHaveLength(0);
    });

    it('goes on after the page is left, and then turns the dot off', async () => {
      const pending = new Subject<void>();
      markRead.mockReturnValue(pending);
      await openFrom('jobs');
      await harness.navigateByUrl('/customers');
      await wait();
      expect(pending.observed, 'the request is not canceled').toBe(true);

      pending.next();
      pending.complete();
      await wait();

      expect(refresh).toHaveBeenCalledTimes(1);
    });
  });

  describe('the list', () => {
    it('shows the four cards of the layout, newest first, with the sentences, Jobs, comments and times', async () => {
      await openFrom('home');

      expect(cards()).toHaveLength(4);
      const shown = cards().map(cardText);
      expect(shown[0]).toMatch(
        /^Dana Pryor rejected invoice I-0004 · \$187\.43 Replace the kitchen faucet "Can you do \$170 instead\?.*" Today, 9:14 AM$/,
      );
      expect(shown[1]).toBe(
        'Marcus Bell paid invoice I-0003 · $96.24 Flush the water heater Yesterday, 6:40 PM',
      );
      expect(shown[2]).toMatch(
        /^Hollis Grant rejected estimate E-0005 · \$141\.65 Look at the AC unit and give a price "Can you do \$120\?.*" Yesterday, 2:05 PM$/,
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
      expect(refresh).not.toHaveBeenCalled();
    });

    it('Try again reads once more, and shows the list when it answers', async () => {
      await openFrom('home');
      expect(read).toHaveBeenCalledTimes(1);

      read.mockReturnValue(answer(layoutNotifications()));
      tryAgain()!.click();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(4);
      expect(tryAgain()).toBeNull();
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('Try again that fails again shows the error again, with no dot cleared', async () => {
      await openFrom('home');

      tryAgain()!.click();
      await wait();

      expect(read).toHaveBeenCalledTimes(2);
      expect(text(page())).toContain(ERROR_TITLE);
      expect(tryAgain()).not.toBeNull();
      expect(refresh).not.toHaveBeenCalled();
    });

    it('shows the loading state while Try again waits, and reads only once for it', async () => {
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

    // Added in the 6.7-T2 PR review; Story 6.7 still asks for it.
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
