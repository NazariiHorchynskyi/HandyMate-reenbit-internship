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
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ProviderShell } from './provider-shell';

const API = 'http://api.test';
const ME_URL = `${API}/api/me`;
const RESEND_URL = `${API}/api/auth/resend-confirmation`;
const SIGN_OUT_URL = `${API}/api/auth/sign-out`;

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
    backend.verify();
    localStorage.clear();
  });

  function query(selector: string): Element | null {
    return harness.routeNativeElement?.querySelector(selector) ?? null;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  /** Answers the GET /api/me that the shell sends when it starts. */
  async function answerMe(me: Me): Promise<void> {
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
    harness.detectChanges();
  }

  /** Opens the shell on /more and answers its GET /api/me. */
  async function openMore(me: Me = { email: 'a@example.com', emailVerified: true }): Promise<void> {
    await harness.navigateByUrl('/more');
    await answerMe(me);
  }

  it('sends / to the first existing tab, Jobs', async () => {
    await harness.navigateByUrl('/');
    await answerMe({ email: 'a@example.com', emailVerified: true });

    expect(url()).toBe('/jobs');
    expect(harness.routeNativeElement?.localName).toBe('app-provider-shell');
  });

  it('shows the navigation with the Jobs and More tabs, More active, on /more', async () => {
    await openMore();

    const links = [...(harness.routeNativeElement?.querySelectorAll('app-main-nav a') ?? [])];
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Jobs', 'More']);
    expect(links[0].getAttribute('aria-current')).toBeNull();
    expect(links[1].getAttribute('aria-current')).toBe('page');
  });

  it('does not show the navigation on the sign-up page', async () => {
    // Sign-up is for signed-out users: with a session, guestGuard sends the user to the first tab (1.3-T3).
    TestBed.inject(AuthService).clear();
    await harness.navigateByUrl('/sign-up');

    expect(query('app-main-nav')).toBeNull();
    expect(query('nav')).toBeNull();
  });

  it('puts the navigation first in the DOM, so the focus order follows desktop reading order', async () => {
    await openMore();

    const children = [...(harness.routeNativeElement?.children ?? [])].map((c) => c.localName);
    expect(children).toEqual(['app-main-nav', 'main']);
  });

  describe('the screen header', () => {
    it('is first in <main>, before the banners, and holds the only heading: More, with no Back', async () => {
      await openMore();

      expect(query('main')?.firstElementChild?.localName).toBe('app-screen-header');
      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('More');
      expect(headings[0].closest('app-screen-header')).not.toBeNull();
      expect(query('app-screen-header a')).toBeNull();
    });

    it('on /jobs holds the only heading, Jobs, with no Back', async () => {
      await harness.navigateByUrl('/jobs');
      await answerMe({ email: 'a@example.com', emailVerified: true });

      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('Jobs');
      expect(headings[0].closest('app-screen-header')).not.toBeNull();
      expect(query('app-screen-header a')).toBeNull();
    });

    it('on /more/account says Account, with Back to /more, and keeps the More tab active', async () => {
      await harness.navigateByUrl('/more/account');
      await answerMe({ email: 'a@example.com', emailVerified: true });

      const headings = harness.routeNativeElement?.querySelectorAll('h1') ?? [];
      expect(headings.length).toBe(1);
      expect(headings[0].textContent?.trim()).toBe('Account');
      const back = query('app-screen-header a[aria-label="Back"]');
      expect(back?.getAttribute('href')).toBe('/more');
      expect(query('app-main-nav a[href="/more"]')?.getAttribute('aria-current')).toBe('page');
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

  it('is not provided in root: outside the shell there is no ToastService', () => {
    expect(() => TestBed.runInInjectionContext(() => inject(ToastService))).toThrow(
      /No provider found for.*ToastService/,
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
