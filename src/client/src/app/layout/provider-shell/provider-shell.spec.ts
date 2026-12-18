import { Location, PlatformLocation } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL } from '../../api/generated/api-client';
import { routes } from '../../app.routes';
import { authInterceptor } from '../../auth/auth.interceptor';
import { AuthService, WEB_LOCKS } from '../../auth/auth.service';
import { StickyActionBar } from '../../shared/ui/sticky-action-bar/sticky-action-bar';
import { NotificationDotService } from '../../shared/notifications/notification-dot.service';
import { answerHasNew } from '../../shared/notifications/notification-dot.testing';
import { RealtimeService } from '../../shared/realtime/realtime.service';
import {
  FakeRealtime,
  notificationCreated,
  provideFakeRealtime,
} from '../../shared/realtime/realtime.testing';
import { CompanyProfileDraftService } from '../../features/company-profile/company-profile-draft.service';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ProviderShell } from './provider-shell';

const API = 'http://api.test';
const ME_URL = `${API}/api/me`;
const RESEND_URL = `${API}/api/auth/resend-confirmation`;
const SIGN_OUT_URL = `${API}/api/auth/sign-out`;
const HAS_NEW_URL = `${API}/api/notifications/has-new`;
const NOTIFICATIONS_URL = `${API}/api/notifications`;

type Me = { email: string; emailVerified: boolean } | 'error';

/** A signed-in user: the screens of the shell are behind the auth guard (1.3-T2). */
function signIn(name = 'a'): void {
  const hour = 60 * 60 * 1000;
  TestBed.inject(AuthService).setSession({
    accessToken: `access-${name}`,
    accessTokenExpiresAt: new Date(Date.now() + hour).toISOString(),
    refreshToken: `refresh-${name}`,
    refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * hour).toISOString(),
  });
}

function asBlob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

/** Lets promises and the generated client's blob reading run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/**
 * Waits for the browser (jsdom traverses history in a task of its own), up to about a second; throws `what` when
 * it has still not happened.
 */
async function waitFor(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  if (!done()) {
    throw new Error(`Timed out after about 1 s waiting for: ${what}`);
  }
}

/** A window `width` px wide for `matchMedia('(min-width: N px)')`; undo with `vi.unstubAllGlobals()`. */
function stubWindowWidth(width: number): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1]),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('ProviderShell', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: WEB_LOCKS, useValue: null },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    signIn();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    // The bell's dot reads `has-new` on every navigation (6.7-T2): the specs that don't look at it leave it unanswered.
    answerHasNew(backend);
    backend.verify();
    localStorage.clear();
  });

  function query<T extends Element = Element>(selector: string): T | null {
    return harness.routeNativeElement?.querySelector<T>(selector) ?? null;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  /** Answers the GET /api/me that the shell sends when it starts, and the bell's `has-new` with `hasNew`. */
  async function answerMe(me: Me, hasNew = false): Promise<void> {
    await settle();
    const request = backend.expectOne(ME_URL);
    if (me === 'error') {
      request.flush(asBlob({ code: 'internal.error' }), {
        status: 500,
        statusText: 'Server Error',
      });
    } else {
      request.flush(asBlob(me));
    }
    await settle();
    answerHasNew(backend, hasNew);
    // The Jobs tab, when it is the open screen, asks for its list.
    for (const jobs of backend.match(`${API}/api/jobs`)) {
      jobs.flush(asBlob({ today: '2026-11-30', items: [] }));
    }
    await settle();
    harness.detectChanges();
  }

  /** Opens the shell on /more and answers its GET /api/me. */
  async function openMore(
    me: Me = { email: 'a@example.com', emailVerified: true },
    hasNew = false,
  ): Promise<void> {
    await harness.navigateByUrl('/more');
    await answerMe(me, hasNew);
  }

  it('sends / to the first existing tab, Home', async () => {
    await harness.navigateByUrl('/');
    await answerMe({ email: 'a@example.com', emailVerified: true });
    backend
      .expectOne(`${API}/api/home`)
      .flush(asBlob({ today: '2026-11-23', hasJobs: false, visits: [] }));
    await settle();

    expect(url()).toBe('/home');
    expect(harness.routeNativeElement?.localName).toBe('app-provider-shell');
  });

  describe('Add job (3.1-T2c)', () => {
    async function openJobs(): Promise<HTMLElement[]> {
      await harness.navigateByUrl('/jobs');
      await answerMe({ email: 'a@example.com', emailVerified: true });
      return [
        ...(harness.routeNativeElement?.querySelectorAll<HTMLElement>(
          'app-main-nav a, app-main-nav button',
        ) ?? []),
      ];
    }

    function nameOf(item: HTMLElement): string | undefined {
      return item.getAttribute('aria-label') ?? item.textContent?.replace(/\s+/g, ' ').trim();
    }

    function newJobDialog(): HTMLElement | null {
      return query<HTMLElement>('[role="dialog"]');
    }

    it('shows the button Add job between the Jobs and Customers links', async () => {
      const items = await openJobs();

      expect(items.map(nameOf)).toEqual(['Home', 'Jobs', 'Add job', 'Customers', 'More']);
      expect(items.map((item) => item.localName)).toEqual(['a', 'a', 'button', 'a', 'a']);
    });

    it('opens the New job sheet over the Jobs screen on a tap, with no route change and one history entry', async () => {
      const items = await openJobs();
      const pushed = vi.spyOn(TestBed.inject(PlatformLocation), 'pushState');
      expect(newJobDialog()).toBeNull();

      items.find((item) => nameOf(item) === 'Add job')!.click();
      await waitFor(() => (harness.detectChanges(), newJobDialog() !== null), 'the New job sheet');
      await settle();

      expect(url()).toBe('/jobs');
      expect(pushed).toHaveBeenCalledOnce();
      expect(TestBed.inject(Location).path()).toBe('/jobs');
      expect(query('h1')?.textContent?.trim()).toBe('Jobs');
      expect(query('[role="dialog"] h2')?.textContent?.trim()).toBe('New job');
      // The sheet comes after the navigation, so the reading order of <main> and the bar is unchanged.
      expect(harness.routeNativeElement?.lastElementChild?.localName).toBe('app-job-form');
    });

    it('opens the sheet from the rail too, from 1024 px', async () => {
      stubWindowWidth(1024);
      try {
        const items = await openJobs();
        const add = items.find((item) => nameOf(item) === 'Add job')!;
        expect(add.closest('app-main-nav')?.nextElementSibling?.localName).toBe('main');

        add.click();
        await waitFor(
          () => (harness.detectChanges(), newJobDialog() !== null),
          'the New job sheet',
        );

        expect(url()).toBe('/jobs');
        expect(query('[role="dialog"] h2')?.textContent?.trim()).toBe('New job');
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('closes the sheet on Cancel, leaves Jobs as it was and gives the focus back to Add job', async () => {
      const items = await openJobs();
      const add = items.find((item) => nameOf(item) === 'Add job')!;
      add.focus();
      add.click();
      await waitFor(() => (harness.detectChanges(), newJobDialog() !== null), 'the New job sheet');
      await settle();

      [...newJobDialog()!.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === 'Cancel')!
        .click();
      await waitFor(() => (harness.detectChanges(), newJobDialog() === null), 'the sheet to close');

      expect(url()).toBe('/jobs');
      expect(query('h1')?.textContent?.trim()).toBe('Jobs');
      expect(document.activeElement).toBe(add);
    });

    it('does not open the sheet on the sign-up page, which has no navigation', async () => {
      TestBed.inject(AuthService).clear();
      await harness.navigateByUrl('/sign-up');

      expect(query('app-main-nav')).toBeNull();
      expect(newJobDialog()).toBeNull();
    });
  });

  it('shows the navigation with the Home, Jobs, Customers and More tabs, More active, on /more', async () => {
    await openMore();

    const links = [...(harness.routeNativeElement?.querySelectorAll('app-main-nav a') ?? [])];
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Home',
      'Jobs',
      'Customers',
      'More',
    ]);
    expect(links[0].getAttribute('aria-current')).toBeNull();
    expect(links[1].getAttribute('aria-current')).toBeNull();
    expect(links[2].getAttribute('aria-current')).toBeNull();
    expect(links[3].getAttribute('aria-current')).toBe('page');
  });

  it('does not show the navigation on the sign-up page', async () => {
    // Sign-up is for signed-out users: with a session, guestGuard sends the user to the first tab (1.3-T3).
    TestBed.inject(AuthService).clear();
    await harness.navigateByUrl('/sign-up');

    expect(query('app-main-nav')).toBeNull();
    expect(query('nav')).toBeNull();
  });

  // Design Note 4.1-T2 tests: the new Estimate form is a full screen over the Job (route `data.fullScreen`). Red by
  // design until the build plugs the Estimate routes into PROVIDER_ROUTES and the shell hides the navigation.
  it('shows no navigation on the full-screen new Estimate form, and the navigation again on the next screen', async () => {
    await harness.navigateByUrl('/jobs/job-1/estimates/new');
    await answerMe({ email: 'a@example.com', emailVerified: true });
    // The screens' own reads (the Job, the profile) are not what this test is about.
    backend.match(() => true);
    harness.detectChanges();

    expect(url()).toBe('/jobs/job-1/estimates/new');
    expect(query('app-main-nav')).toBeNull();

    await harness.navigateByUrl('/more');
    await settle();
    backend.match(() => true);
    harness.detectChanges();

    expect(url()).toBe('/more');
    expect(query('app-main-nav')).not.toBeNull();
  });

  it('from 1024 px shows no rail on the full-screen new Estimate form, and the rail again on the next screen', async () => {
    stubWindowWidth(1024);
    try {
      await harness.navigateByUrl('/jobs/job-1/estimates/new');
      await answerMe({ email: 'a@example.com', emailVerified: true });
      // The screens' own reads (the Job, the profile) are not what this test is about.
      backend.match(() => true);
      harness.detectChanges();

      expect(url()).toBe('/jobs/job-1/estimates/new');
      expect(query('app-main-nav')).toBeNull();

      await harness.navigateByUrl('/more');
      await settle();
      backend.match(() => true);
      harness.detectChanges();

      expect(url()).toBe('/more');
      expect(harness.routeNativeElement?.firstElementChild?.localName).toBe('app-main-nav');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  describe('the navigation follows the reading order', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    function order(): string[] {
      return [...(harness.routeNativeElement?.children ?? [])].map((c) => c.localName);
    }

    it('below 1024 px (1023 px), the tab bar is after <main>, so it is reached last', async () => {
      stubWindowWidth(1023);
      await openMore();

      expect(order()).toEqual(['main', 'app-main-nav']);
    });

    it('from 1024 px, the rail is before <main>, so it is reached first', async () => {
      stubWindowWidth(1024);
      await openMore();

      expect(order()).toEqual(['app-main-nav', 'main']);
    });

    it.each([
      [360, ['main', 'app-main-nav']],
      [1024, ['app-main-nav', 'main']],
    ])(
      'on /customers at %i px, New customer is the last thing in <main>',
      async (width, expected) => {
        stubWindowWidth(width);
        await harness.navigateByUrl('/customers');
        await answerMe({ email: 'a@example.com', emailVerified: true });
        backend.expectOne(`${API}/api/customers`).flush(asBlob({ items: [], archivedCount: 0 }));
        await settle();

        expect(order()).toEqual(expected);
        const screen = query('main')!.lastElementChild!;
        expect(screen.localName).toBe('app-customers-page');
        expect(screen.lastElementChild?.localName).toBe('app-sticky-action-bar');
        expect(screen.lastElementChild?.textContent?.trim()).toBe('New customer');
      },
    );

    it('without matchMedia (jsdom), in the phone order', async () => {
      await openMore();

      expect(order()).toEqual(['main', 'app-main-nav']);
    });
  });

  describe('the screen header', () => {
    it('is first in <main>, before the banners, and holds the only heading: More, in title size, with no back', async () => {
      await openMore();

      expect(query('main')?.firstElementChild?.localName).toBe('app-screen-header');
      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('More');
      expect(headings[0].closest('app-screen-header')).not.toBeNull();
      expect([...headings[0].classList]).toEqual(['title']);
      expect(query('app-screen-header [aria-label^="Back"]')).toBeNull();
    });

    it('on /jobs holds the only heading, Jobs, in the same title size, with no back', async () => {
      await harness.navigateByUrl('/jobs');
      await answerMe({ email: 'a@example.com', emailVerified: true });

      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('Jobs');
      expect(headings[0].closest('app-screen-header')).not.toBeNull();
      expect([...headings[0].classList]).toEqual(['title']);
      expect(query('app-screen-header [aria-label^="Back"]')).toBeNull();
    });

    it('on /customers holds the only heading, Customers, with the third tab active and New customer in the page', async () => {
      await harness.navigateByUrl('/customers');
      await answerMe({ email: 'a@example.com', emailVerified: true });
      backend.expectOne(`${API}/api/customers`).flush(asBlob({ items: [], archivedCount: 0 }));
      await settle();

      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('Customers');
      expect(headings[0].closest('app-screen-header')).not.toBeNull();
      expect(query('app-screen-header [aria-label^="Back"]')).toBeNull();

      const links = [...(harness.routeNativeElement?.querySelectorAll('app-main-nav a') ?? [])];
      expect(links[2].textContent?.trim()).toBe('Customers');
      expect(links[2].getAttribute('aria-current')).toBe('page');
      expect(query('app-customers-page button')?.textContent?.trim()).toBe('New customer');
    });

    it('on /more/account says Account, with ‹ More, and keeps the More tab active', async () => {
      await harness.navigateByUrl('/more/account');
      await answerMe({ email: 'a@example.com', emailVerified: true });

      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('Account');
      expect(query('app-screen-header button[aria-label="Back to More"]')).not.toBeNull();
      expect(query('app-main-nav a[href="/more"]')?.getAttribute('aria-current')).toBe('page');
    });

    it('‹ More on /more/account opened directly goes to /more in place of the entry', async () => {
      await harness.navigateByUrl('/more/account');
      await answerMe({ email: 'a@example.com', emailVerified: true });
      const location = TestBed.inject(Location);
      const historyBack = vi.spyOn(location, 'back');
      const historyLength = history.length;

      query<HTMLButtonElement>('app-screen-header button[aria-label="Back to More"]')!.click();
      await settle();
      harness.detectChanges();

      expect(historyBack).not.toHaveBeenCalled();
      expect(url()).toBe('/more');
      expect(history.length).toBe(historyLength);
      expect(query('h1')?.textContent?.trim()).toBe('More');
    });

    it('‹ More after More → Account goes back in the browser history to More', async () => {
      // The app does this in its initial navigation, which the harness skips: the router follows browser Back.
      TestBed.inject(Router).setUpLocationChangeListener();
      await openMore();
      query<HTMLAnchorElement>('a[href="/more/account"]')!.click();
      await settle();
      harness.detectChanges();
      expect(url()).toBe('/more/account');
      const historyBack = vi.spyOn(TestBed.inject(Location), 'back');

      query<HTMLButtonElement>('app-screen-header button[aria-label="Back to More"]')!.click();
      await waitFor(() => url() === '/more', 'the router to reach /more');
      harness.detectChanges();

      expect(historyBack).toHaveBeenCalledOnce();
      expect(url()).toBe('/more');
      expect(query('h1')?.textContent?.trim()).toBe('More');
    });

    // Design Note 6.7-T2: the bell and the Notifications screen share the one NotificationDotService the shell provides.
    describe('the bell and Notifications (6.7-T2)', () => {
      function bell(): HTMLButtonElement | null {
        return query<HTMLButtonElement>('app-screen-header button.bell');
      }

      it('reads GET /api/notifications/has-new when a screen opens and shows no dot while nothing is new', async () => {
        await harness.navigateByUrl('/more');
        await settle();
        const read = backend.expectOne(HAS_NEW_URL);
        expect(read.request.method).toBe('GET');
        expect(read.request.headers.get('Authorization')).toBe('Bearer access-a');
        expect(bell()!.getAttribute('aria-label'), 'no answer yet').toBe('Notifications');

        read.flush(asBlob({ hasNew: false }));
        backend.expectOne(ME_URL).flush(asBlob({ email: 'a@example.com', emailVerified: true }));
        await settle();
        harness.detectChanges();

        expect(bell()!.getAttribute('aria-label')).toBe('Notifications');
        expect(bell()!.querySelector('.dot')).toBeNull();
      });

      it('shows the red dot and the name "Notifications, new" when has-new says true', async () => {
        await openMore({ email: 'a@example.com', emailVerified: true }, true);

        expect(bell()!.getAttribute('aria-label')).toBe('Notifications, new');
        expect(bell()!.querySelector('.dot')).not.toBeNull();
      });

      it('shows no dot and no error when the read fails', async () => {
        await harness.navigateByUrl('/more');
        await settle();
        backend
          .expectOne(HAS_NEW_URL)
          .flush(asBlob({ code: 'internal.error' }), { status: 500, statusText: 'Server Error' });
        backend.expectOne(ME_URL).flush(asBlob({ email: 'a@example.com', emailVerified: true }));
        await settle();
        harness.detectChanges();

        expect(bell()!.getAttribute('aria-label')).toBe('Notifications');
        expect(query('app-banner')).toBeNull();
      });

      it('a tap opens /notifications as a new entry; its one POST turns the dot off and cancels a has-new in flight', async () => {
        await openMore({ email: 'a@example.com', emailVerified: true }, true);

        bell()!.click();
        await waitFor(() => url() === '/notifications', 'the router to reach /notifications');
        await settle();
        const posted = backend.expectOne(NOTIFICATIONS_URL);
        const pendingRead = backend.expectOne(HAS_NEW_URL);
        expect(posted.request.method).toBe('POST');
        expect(url()).toBe('/notifications');
        const dot = harness.routeDebugElement!.injector.get(NotificationDotService);
        expect(dot.hasNew(), 'still new until the POST answers').toBe(true);

        posted.flush(asBlob({ notifications: [] }));
        await settle();
        harness.detectChanges();

        expect(dot.hasNew()).toBe(false);
        expect(pendingRead.cancelled, 'the older read is cancelled').toBe(true);
        expect(query('h1')?.textContent?.trim()).toBe('Notifications');
        expect(bell(), 'no bell on Notifications').toBeNull();
        expect(
          query('app-main-nav a[href="/more"]')?.getAttribute('aria-current'),
          'More stays the active tab',
        ).toBe('page');
      });
    });
  });

  describe('the signed-in user and the email banner', () => {
    it('reads GET /api/me with the access token when the shell starts, and shows no banner while it loads', async () => {
      await harness.navigateByUrl('/more');
      await settle();

      const request = backend.expectOne(ME_URL);
      expect(request.request.headers.get('Authorization')).toBe('Bearer access-a');
      expect(query('app-banner')).toBeNull();

      request.flush(asBlob({ email: 'a@example.com', emailVerified: true }));
      await settle();
    });

    it('shows no banner when the email is verified', async () => {
      await openMore({ email: 'a@example.com', emailVerified: true });

      expect(query('app-banner')).toBeNull();
    });

    it('shows no banner when GET /api/me fails', async () => {
      await openMore('error');

      expect(query('app-banner')).toBeNull();
    });

    it('shows "Confirm your email" with Resend confirmation above the screen, inside the shell', async () => {
      await openMore({ email: 'a@example.com', emailVerified: false });

      const content = query('main')?.children;
      expect([...(content ?? [])].map((c) => c.localName).slice(0, 4)).toEqual([
        'app-screen-header',
        'app-banner-outlet',
        'app-toast-outlet',
        'router-outlet',
      ]);
      expect(query('app-banner-outlet')?.textContent).toContain('Confirm your email');
      expect(query('app-banner-outlet button.action')?.textContent?.trim()).toBe(
        'Resend confirmation',
      );
    });

    it('resends with the token and no body, then reads GET /api/me again; the banner goes once the email is verified', async () => {
      await openMore({ email: 'a@example.com', emailVerified: false });

      query('app-banner-outlet button.action')!.dispatchEvent(new MouseEvent('click'));
      await settle();
      const resend = backend.expectOne(RESEND_URL);
      expect(resend.request.method).toBe('POST');
      expect(resend.request.body).toBeNull();
      expect(resend.request.headers.get('Authorization')).toBe('Bearer access-a');
      resend.flush(null, { status: 202, statusText: 'Accepted' });
      await answerMe({ email: 'a@example.com', emailVerified: true });

      expect(query('app-banner')).toBeNull();
    });

    it('does not read GET /api/me on the sign-up page, and shows no banners there', async () => {
      TestBed.inject(AuthService).clear();
      await harness.navigateByUrl('/sign-up');

      expect(query('app-banner-outlet')).toBeNull();
      backend.expectNone(ME_URL);
    });

    it('leaves nothing of the old user behind after Sign out: the next shell reads its own user', async () => {
      await openMore({ email: 'old@example.com', emailVerified: false });
      expect(query('app-banner')).not.toBeNull();

      const signOut = TestBed.inject(AuthService).signOut();
      await settle();
      backend.expectOne(SIGN_OUT_URL).flush(null, { status: 204, statusText: 'No Content' });
      await signOut;
      await settle();
      expect(url()).toBe('/sign-in');
      expect(query('app-banner-outlet')).toBeNull();

      signIn('b');
      await harness.navigateByUrl('/more');
      await settle();
      const request = backend.expectOne(ME_URL);
      expect(request.request.headers.get('Authorization')).toBe('Bearer access-b');
      // Not the old banner, not even for a moment, while the new user loads.
      expect(query('app-banner')).toBeNull();
      request.flush(asBlob({ email: 'new@example.com', emailVerified: true }));
      await settle();
      harness.detectChanges();

      expect(query('app-banner')).toBeNull();
    });
  });
});

describe('ProviderShell live updates (Design Note live updates T2)', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let fake: FakeRealtime;

  beforeEach(async () => {
    localStorage.clear();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    fake = new FakeRealtime();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: WEB_LOCKS, useValue: null },
        provideFakeRealtime(fake),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    signIn();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    answerHasNew(backend);
    backend.verify();
    localStorage.clear();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  async function openMore(): Promise<void> {
    await harness.navigateByUrl('/more');
    await settle();
    backend.expectOne(ME_URL).flush(asBlob({ email: 'a@example.com', emailVerified: true }));
    answerHasNew(backend);
    await settle();
    harness.detectChanges();
  }

  function bell(): HTMLButtonElement | null {
    return (
      harness.routeNativeElement?.querySelector<HTMLButtonElement>(
        'app-screen-header button.bell',
      ) ?? null
    );
  }

  it('connects to the Provider hub once when the shell starts, with the access token', async () => {
    await openMore();

    expect(fake.connections).toHaveLength(1);
    expect(fake.connection.url).toBe(`${API}/hubs/provider?ngsw-bypass=true`);
    expect(fake.connection.tokens).toEqual(['access-a']);
    expect(harness.routeDebugElement!.injector.get(RealtimeService).connected()).toBe(true);
  });

  it('turns the bell dot on for an event, with no has-new read', async () => {
    await openMore();
    expect(bell()!.getAttribute('aria-label')).toBe('Notifications');

    fake.connection.emit(notificationCreated());
    await settle();
    harness.detectChanges();

    expect(bell()!.getAttribute('aria-label')).toBe('Notifications, new');
    backend.expectNone(HAS_NEW_URL);
  });

  it('stops the connection on Sign out, and the next shell connects again', async () => {
    await openMore();
    const first = fake.connection;

    const signOut = TestBed.inject(AuthService).signOut();
    await settle();
    backend.expectOne(SIGN_OUT_URL).flush(null, { status: 204, statusText: 'No Content' });
    await signOut;
    await settle();

    expect(first.stopCalls).toBe(1);
    expect(first.state).toBe('Disconnected');

    signIn('b');
    await openMore();
    expect(fake.connections).toHaveLength(2);
    expect(fake.connection.tokens).toEqual(['access-b']);
  });
});

@Component({
  selector: 'app-screen-one',
  template: '<p class="screen">One</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ScreenOne {}

@Component({
  selector: 'app-screen-two',
  template: '<p class="screen">Two</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ScreenTwo {}

@Component({
  selector: 'app-screen-with-bar',
  imports: [StickyActionBar],
  template: `
    <p class="screen">With a bar</p>
    <app-sticky-action-bar><button type="button">Save</button></app-sticky-action-bar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ScreenWithBar {}

describe('ProviderShell toast', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: ProviderShell,
            children: [
              { path: 'one', component: ScreenOne },
              { path: 'two', component: ScreenTwo },
              { path: 'bar', component: ScreenWithBar },
            ],
          },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/one');
    // The shell reads GET /api/me when it starts; a failure is fine here, the banner is not under test.
    await settle();
    for (const request of backend.match(ME_URL)) {
      request.flush(asBlob({ code: 'internal.error' }), {
        status: 500,
        statusText: 'Server Error',
      });
    }
    await settle();
    harness.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function outlet(): HTMLElement {
    return harness.routeNativeElement!.querySelector<HTMLElement>('main app-toast-outlet')!;
  }

  function toastService(): ToastService {
    return harness.routeDebugElement!.injector.get(ToastService);
  }

  it('has the live region in the shell, empty, before any toast', () => {
    expect(outlet().getAttribute('role')).toBe('status');
    expect(outlet().getAttribute('aria-live')).toBe('polite');
    expect(outlet().getAttribute('aria-atomic')).toBe('true');
    expect(outlet().children.length).toBe(0);
  });

  it('places the toast outlet after the banner outlet', () => {
    const names = [...harness.routeNativeElement!.querySelector('main')!.children].map(
      (child) => child.localName,
    );

    expect(names).toEqual([
      'app-screen-header',
      'app-banner-outlet',
      'app-toast-outlet',
      'router-outlet',
      'app-screen-one',
    ]);
  });

  it('puts a screen with a sticky action bar last in <main>, with the bar last in the screen, before the tab bar', async () => {
    await harness.navigateByUrl('/bar');
    harness.detectChanges();

    const shell = harness.routeNativeElement!;
    expect([...shell.children].map((child) => child.localName)).toEqual(['main', 'app-main-nav']);
    const screen = shell.querySelector('main')!.lastElementChild!;
    expect(screen.localName).toBe('app-screen-with-bar');
    expect(screen.lastElementChild?.localName).toBe('app-sticky-action-bar');
  });

  it('is not provided in root: outside the shell there is no ToastService', () => {
    expect(() => TestBed.runInInjectionContext(() => inject(ToastService))).toThrow(
      /No provider found for.*ToastService/,
    );
  });

  it('provides the Company profile draft in the shell, not in root, so Sign out leaves none for the next user', () => {
    const draft = harness.routeDebugElement!.injector.get(CompanyProfileDraftService);
    expect(draft).toBeInstanceOf(CompanyProfileDraftService);
    expect(() => TestBed.runInInjectionContext(() => inject(CompanyProfileDraftService))).toThrow(
      /No provider found for.*CompanyProfileDraftService/,
    );
  });

  it('keeps the toast across a change of screen, and removes it 6 s after the call', async () => {
    vi.useFakeTimers();
    toastService().show('Saved.');
    harness.detectChanges();
    expect(outlet().textContent).toContain('Saved.');

    vi.advanceTimersByTime(3000);
    await harness.navigateByUrl('/two');
    harness.detectChanges();

    expect(harness.routeNativeElement!.querySelector('.screen')?.textContent).toBe('Two');
    expect(outlet().textContent).toContain('Saved.');

    vi.advanceTimersByTime(2999);
    harness.detectChanges();
    expect(outlet().textContent).toContain('Saved.');

    vi.advanceTimersByTime(1);
    harness.detectChanges();
    expect(outlet().textContent).not.toContain('Saved.');
    expect(outlet().children.length).toBe(0);
  });

  it('clears the timer when the shell is destroyed', () => {
    vi.useFakeTimers();
    const service = toastService();
    service.show('Saved.');

    TestBed.resetTestingModule();
    vi.advanceTimersByTime(6000);

    // The timer was cleared with the shell: it never ran.
    expect(service.toast()?.message).toBe('Saved.');
  });
});
