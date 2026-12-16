import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, AuthSessionResponse } from './api/generated/api-client';
import { routes } from './app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { AuthService, WEB_LOCKS } from './auth/auth.service';
import { REFRESH_TOKEN_KEY, SESSION_ENDED_KEY } from './auth/token-storage';
import { SignInService } from './features/auth/sign-in/sign-in.service';
import { TOKEN, publicEstimate } from './features/estimates/estimates.testing';
import { INVOICE_TOKEN, publicInvoice } from './features/invoices/invoices.testing';
import { PROVIDER_ROUTES, firstTabUrl } from './layout/provider-shell/provider-routes';
import { answerHasNew } from './shared/notifications/notification-dot.testing';

const API = 'http://api.test';
const NOW = Date.parse('2026-11-04T12:00:00Z');
const HOUR = 60 * 60 * 1000;

/** Where `/` opens for a signed-in user: the first tab, whichever that is (More until Jobs exists). */
const FIRST_TAB = firstTabUrl(PROVIDER_ROUTES);

function session(name: string): AuthSessionResponse {
  return {
    accessToken: `access-${name}`,
    accessTokenExpiresAt: new Date(NOW + HOUR).toISOString(),
    refreshToken: `refresh-${name}`,
    refreshTokenExpiresAt: new Date(NOW + 7 * 24 * HOUR).toISOString(),
  };
}

/**
 * Answers the GET /api/me that the signed-in shell sends when it starts (the banner has its own tests), the
 * GET /api/jobs of the Jobs tab with no Jobs (its own tests are in the Jobs page spec), and the GET /api/home of the
 * Home tab, the first one (its own tests are in the Home page spec).
 */
async function answerMe(backend: HttpTestingController): Promise<void> {
  await settle();
  for (const request of backend.match(`${API}/api/me`)) {
    request.flush(json({ email: 'a@example.com', emailVerified: true, providerId: 'p-1' }));
  }
  await settle();
  for (const request of backend.match(`${API}/api/jobs`)) {
    request.flush(json({ today: '2026-11-30', items: [] }));
  }
  await settle();
  for (const request of backend.match(`${API}/api/home`)) {
    request.flush(
      json({ today: '2026-11-04', businessName: 'Green Lawn Care', hasJobs: false, visits: [] }),
    );
  }
  await settle();
}

function json(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('routes', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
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
  });

  afterEach(() => {
    // The shell's bell reads `has-new` on each navigation (6.7-T2); these specs don't look at it.
    answerHasNew(backend);
    backend.verify();
    vi.useRealTimers();
    // The tests run without isolation, so a token left here would reach the next spec file in the same worker
    // (`guestGuard` then sends `/sign-in` to `/`).
    localStorage.clear();
  });

  /** True when the signed-in app (the provider shell) is shown, whichever tab is open. */
  function inApp(harness: RouterTestingHarness): boolean {
    return (harness.routeNativeElement as HTMLElement | null)?.localName === 'app-provider-shell';
  }

  /** The "Please sign in again" banner of P-01, or null. */
  function expiredBanner(harness: RouterTestingHarness): HTMLElement | null {
    return (
      (harness.routeNativeElement as HTMLElement | null)?.querySelector<HTMLElement>(
        'app-banner.banner-info',
      ) ?? null
    );
  }

  function rejectedRefresh(): Blob {
    const rejected = { status: 401, code: 'auth.refresh_token_invalid', title: 'x', type: 't' };
    return new Blob([JSON.stringify(rejected)], { type: 'application/problem+json' });
  }

  function heading(harness: RouterTestingHarness): string | undefined {
    return (harness.routeNativeElement as HTMLElement | null)
      ?.querySelector('h1')
      ?.textContent?.trim();
  }

  it('sends a signed-out user from the home page to P-01', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(heading(harness)).toBe('Sign in');
  });

  it('opens P-01 without a session', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/sign-in');

    expect(heading(harness)).toBe('Sign in');
  });

  it('opens the first tab for a signed-in user', async () => {
    TestBed.inject(AuthService).setSession(session('a'));
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');
    await answerMe(backend);

    expect(TestBed.inject(Router).url).toBe(FIRST_TAB);
    expect(inApp(harness)).toBe(true);
  });

  it('opens / as the Home tab, titled "Home", with the tabs Home, Jobs, Customers, then More', async () => {
    TestBed.inject(AuthService).setSession(session('a'));
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');
    await answerMe(backend);

    const shell = harness.routeNativeElement as HTMLElement;
    expect(TestBed.inject(Router).url).toBe('/home');
    expect(TestBed.inject(Title).getTitle()).toBe('Home');
    expect(shell.querySelectorAll('h1')).toHaveLength(1);
    expect(shell.querySelector('app-home-page .lead')?.textContent?.trim()).toBe('Welcome,');
    expect(shell.querySelector('app-home-page .business-name')?.textContent?.trim()).toBe(
      'Green Lawn Care',
    );
    expect(
      [...shell.querySelectorAll('app-main-nav a')].map((link) => link.textContent?.trim()),
    ).toEqual(['Home', 'Jobs', 'Customers', 'More']);
  });

  it('sends a signed-out user from P-02 onboarding to P-01, remembering it', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/onboarding');

    expect(TestBed.inject(Router).url).toBe('/sign-in?returnUrl=%2Fonboarding');
    expect(heading(harness)).toBe('Sign in');
  });

  it('sends a signed-out Provider who opens a Job from an email link (/jobs/{id}) to P-01, remembering that Job (6.6-T1)', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/jobs/0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d');

    expect(TestBed.inject(Router).url).toBe(
      '/sign-in?returnUrl=%2Fjobs%2F0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d',
    );
    expect(heading(harness)).toBe('Sign in');
  });

  it('opens P-02 onboarding for a signed-in user outside the shell, reading the Provider id', async () => {
    TestBed.inject(AuthService).setSession(session('a'));
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/onboarding');
    await answerMe(backend);

    expect(TestBed.inject(Router).url).toBe('/onboarding');
    expect(heading(harness)).toBe('Set up your business');
    expect(inApp(harness)).toBe(false);
  });

  it('after a page reload, refreshes with the stored token and opens the first tab', async () => {
    // A reload keeps only the refresh token: the access token lived in memory.
    localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');
    const harness = await RouterTestingHarness.create();

    const navigation = harness.navigateByUrl('/');
    await settle();
    backend
      .expectOne(`${API}/api/auth/refresh`)
      .flush(new Blob([JSON.stringify(session('new'))], { type: 'application/json' }));
    await navigation;
    await answerMe(backend);

    expect(TestBed.inject(Router).url).toBe(FIRST_TAB);
    expect(inApp(harness)).toBe(true);
  });

  it.each(['/sign-in', '/sign-up'])(
    'sends a signed-in user from %s to the first tab',
    async (page) => {
      TestBed.inject(AuthService).setSession(session('a'));
      const harness = await RouterTestingHarness.create();

      await harness.navigateByUrl(page);
      await answerMe(backend);

      expect(TestBed.inject(Router).url).toBe(FIRST_TAB);
      expect(inApp(harness)).toBe(true);
    },
  );

  it('opens P-01 without a loop when the stored refresh token is rejected', async () => {
    // E.g. 7 days without activity: the token is still stored, but the server no longer accepts it.
    localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-expired');
    const harness = await RouterTestingHarness.create();

    const navigation = harness.navigateByUrl('/sign-in');
    await settle();
    const rejected = { status: 401, code: 'auth.refresh_token_invalid', title: 'x', type: 't' };
    const body = new Blob([JSON.stringify(rejected)], { type: 'application/problem+json' });
    backend
      .expectOne(`${API}/api/auth/refresh`)
      .flush(body, { status: 401, statusText: 'Unauthorized' });
    await navigation;
    await settle();

    // The token is cleared before P-01 opens, so guestGuard does not send the user back: no loop.
    // The home page is not remembered: sign-in goes there anyway.
    expect(TestBed.inject(Router).url).toBe('/sign-in?reason=expired');
    expect(heading(harness)).toBe('Sign in');
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    backend.expectNone(`${API}/api/auth/refresh`);
  });

  it('on a page open with a rejected refresh token, opens P-01 with the message and that page as the way back', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-expired');
    const harness = await RouterTestingHarness.create();

    const navigation = harness.navigateByUrl('/more?x=1');
    await settle();
    backend
      .expectOne(`${API}/api/auth/refresh`)
      .flush(rejectedRefresh(), { status: 401, statusText: 'Unauthorized' });
    await navigation;
    await settle();

    expect(TestBed.inject(Router).url).toBe('/sign-in?reason=expired&returnUrl=%2Fmore%3Fx%3D1');
    expect(heading(harness)).toBe('Sign in');
    expect(expiredBanner(harness)?.textContent?.trim()).toBe(
      'Please sign in again. Your drafts are saved.',
    );
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_ENDED_KEY)).not.toBeNull();
    backend.expectNone(`${API}/api/auth/refresh`);
  });

  it('when an action finds the session expired, opens P-01 with the message and the current screen', async () => {
    TestBed.inject(AuthService).setSession(session('a'));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/more');
    await answerMe(backend);
    const action = firstValueFrom(TestBed.inject(HttpClient).get(`${API}/api/jobs`)).catch(
      () => 'failed',
    );
    await settle();

    backend.expectOne(`${API}/api/jobs`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await settle();
    backend
      .expectOne(`${API}/api/auth/refresh`)
      .flush(rejectedRefresh(), { status: 401, statusText: 'Unauthorized' });
    await action;
    await settle();

    expect(TestBed.inject(Router).url).toBe('/sign-in?reason=expired&returnUrl=%2Fmore');
    expect(expiredBanner(harness)).not.toBeNull();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  describe('other tab', () => {
    /** What the browser does in this tab when another tab removes the refresh token. */
    function otherTabRemovesToken(marker: boolean): void {
      if (marker) {
        localStorage.setItem(SESSION_ENDED_KEY, '1');
      }
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      window.dispatchEvent(new StorageEvent('storage', { key: REFRESH_TOKEN_KEY, newValue: null }));
    }

    it('opens P-01 with the message and its own screen when the other tab found the session expired', async () => {
      TestBed.inject(AuthService).setSession(session('a'));
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/more');
      await answerMe(backend);

      otherTabRemovesToken(true);
      await settle();

      expect(TestBed.inject(Router).url).toBe('/sign-in?reason=expired&returnUrl=%2Fmore');
      expect(expiredBanner(harness)).not.toBeNull();
    });

    it('opens plain P-01 without a message when the other tab signed out', async () => {
      TestBed.inject(AuthService).setSession(session('a'));
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/more');
      await answerMe(backend);

      otherTabRemovesToken(false);
      await settle();

      expect(TestBed.inject(Router).url).toBe('/sign-in');
      expect(expiredBanner(harness)).toBeNull();
    });
  });

  describe('after sign-in', () => {
    async function signInWith(returnUrl: string | null): Promise<void> {
      const result = TestBed.inject(SignInService).signIn('frank@x.com', 'Abcdefg1', returnUrl);
      await settle();
      backend
        .expectOne(`${API}/api/auth/sign-in`)
        .flush(new Blob([JSON.stringify(session('new'))], { type: 'application/json' }));
      await result;
      await settle();
      // Signing in opens the shell (a page of the app), which asks for GET /api/me.
      await answerMe(backend);
    }

    it('returns to the screen the session expired on', async () => {
      await RouterTestingHarness.create('/sign-in?reason=expired&returnUrl=%2Fmore%3Fx%3D1');

      await signInWith('/more?x=1');

      expect(TestBed.inject(Router).url).toBe('/more?x=1');
    });

    it('returns a signed-out user to the page they opened, with no message', async () => {
      // A saved link opened without a session: nothing expired, so there is no message, but the page is remembered.
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/more?x=1');
      const router = TestBed.inject(Router);

      expect(router.url).toBe('/sign-in?returnUrl=%2Fmore%3Fx%3D1');
      expect(expiredBanner(harness)).toBeNull();

      await signInWith(router.parseUrl(router.url).queryParams['returnUrl']);

      expect(router.url).toBe('/more?x=1');
    });

    it('does not remember the home page for a signed-out user', async () => {
      await RouterTestingHarness.create('/');

      expect(TestBed.inject(Router).url).toBe('/sign-in');
    });

    it.each([
      '//evil.com',
      'https://evil.com',
      '/\\evil.com',
      '/sign-in',
      '',
      '/(popup:x)',
      '/more/(x:sign-in)',
    ])('lands on the first tab for the bad returnUrl %j', async (returnUrl) => {
      await RouterTestingHarness.create('/sign-in');

      await signInWith(returnUrl);

      expect(TestBed.inject(Router).url).toBe(FIRST_TAB);
    });
  });

  it('opens the first tab without a loop when the refresh fails on the network', async () => {
    // Offline with a stored session: the session may still be valid, so the user is not signed out.
    localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');
    const harness = await RouterTestingHarness.create();

    const navigation = harness.navigateByUrl('/sign-in');
    // authGuard runs on `/` and again on the redirect to the first tab, so each check tries a refresh.
    for (let attempt = 0; attempt < 5; attempt++) {
      await settle();
      const refreshes = backend.match(`${API}/api/auth/refresh`);
      if (refreshes.length === 0) {
        break;
      }
      for (const refresh of refreshes) {
        refresh.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
      }
    }
    await navigation;
    await settle();
    // The shell's GET /api/me found no access token and tried a refresh too, with the same outcome.
    for (const refresh of backend.match(`${API}/api/auth/refresh`)) {
      refresh.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    }
    await settle();

    expect(TestBed.inject(Router).url).toBe(FIRST_TAB);
    expect(inApp(harness)).toBe(true);
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-old');
    backend.expectNone(`${API}/api/auth/refresh`);
  });

  it('after Sign out, opens P-01 (the guest guard sees no stored token)', async () => {
    // guestGuard sends a user with a stored token from /sign-in to /, so sign-out must clear the token before it
    // opens P-01; otherwise the user would stay in the app.
    TestBed.inject(AuthService).setSession(session('a'));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    await answerMe(backend);
    expect(inApp(harness)).toBe(true);

    const signOut = TestBed.inject(AuthService).signOut();
    await settle();
    backend
      .expectOne(`${API}/api/auth/sign-out`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await signOut;
    await settle();

    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(heading(harness)).toBe('Sign in');
    expect(expiredBanner(harness)).toBeNull();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('after Sign out, shows no message even when a marker was left behind', async () => {
    TestBed.inject(AuthService).setSession(session('a'));
    // A marker that appears while signed in (e.g. written by another tab) must not turn the sign-out into expiry.
    localStorage.setItem(SESSION_ENDED_KEY, '1');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    await answerMe(backend);

    const signOut = TestBed.inject(AuthService).signOut();
    await settle();
    backend
      .expectOne(`${API}/api/auth/sign-out`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await signOut;
    await settle();

    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(expiredBanner(harness)).toBeNull();
    expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
  });

  it('sends unknown URLs to the home page (and so to P-01 when signed out, remembering the URL)', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/no-such-page');

    expect(TestBed.inject(Router).url).toBe('/sign-in?returnUrl=%2Fno-such-page');
    expect(expiredBanner(harness)).toBeNull();
  });

  it('opens plain P-01 without a message for a user who never signed in', async () => {
    // `/` is the home page: the guard finds no token and sends the user to P-01 (the home page is not remembered).
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(expiredBanner(harness)).toBeNull();
    backend.expectNone(`${API}/api/auth/refresh`);
  });

  describe('/reset-password (1.4-T2)', () => {
    it('opens the reset page for a user who never signed in, without a redirect', async () => {
      const harness = await RouterTestingHarness.create();

      await harness.navigateByUrl('/reset-password');

      expect(TestBed.inject(Router).url).toBe('/reset-password');
      expect(heading(harness)).toBe('Forgot your password?');
      backend.expectNone(`${API}/api/auth/refresh`);
    });

    it('opens it with a stale refresh token in storage: no guard, no refresh', async () => {
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-stale');
      const harness = await RouterTestingHarness.create();

      await harness.navigateByUrl('/reset-password');
      await settle();

      expect(TestBed.inject(Router).url).toBe('/reset-password');
      expect(heading(harness)).toBe('Forgot your password?');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-stale');
      backend.expectNone(`${API}/api/auth/refresh`);
    });

    it('opens it for a signed-in user too', async () => {
      TestBed.inject(AuthService).setSession(session('a'));
      const harness = await RouterTestingHarness.create();

      await harness.navigateByUrl('/reset-password');

      expect(TestBed.inject(Router).url).toBe('/reset-password');
      expect(heading(harness)).toBe('Forgot your password?');
    });
  });

  describe('/e/:token, the Customer page (4.7-T2)', () => {
    const ESTIMATE_URL = `${API}/api/public/estimates/${TOKEN}`;

    /** Opens the Customer's link and answers its read; the request must carry no access token. */
    async function openLink(harness: RouterTestingHarness): Promise<void> {
      const navigation = harness.navigateByUrl(`/e/${TOKEN}`);
      // The first open also loads the page's chunk: wait until its read is sent.
      let requests = backend.match(ESTIMATE_URL);
      for (let attempt = 0; attempt < 20 && requests.length === 0; attempt++) {
        await settle();
        requests = backend.match(ESTIMATE_URL);
      }
      expect(requests).toHaveLength(1);
      const [request] = requests;
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush(json(publicEstimate()));
      await navigation;
      await settle();
      harness.detectChanges();
    }

    /** The page is shown on its own: no screen header and no tab bar of the signed-in shell. */
    function expectCustomerPage(harness: RouterTestingHarness): void {
      const page = harness.routeNativeElement as HTMLElement;
      expect(TestBed.inject(Router).url).toBe(`/e/${TOKEN}`);
      expect(page.localName).toBe('app-customer-estimate-page');
      expect(inApp(harness)).toBe(false);
      expect(document.querySelector('app-screen-header, app-main-nav')).toBeNull();
      expect(page.textContent).toContain('Estimate E-0001');
      // The tab names the Estimate and the business (review fix of 4.7-T2).
      expect(TestBed.inject(Title).getTitle()).toBe('Estimate E-0001 from Green Lawn Care');
    }

    it('opens without a session: no guard, no header or tab bar, no Authorization header', async () => {
      const harness = await RouterTestingHarness.create();

      await openLink(harness);

      expectCustomerPage(harness);
      backend.expectNone(`${API}/api/auth/refresh`);
    });

    it('opens with a session in storage, still with no Authorization header and no read of /api/me', async () => {
      TestBed.inject(AuthService).setSession(session('a'));
      const harness = await RouterTestingHarness.create();

      await openLink(harness);

      expectCustomerPage(harness);
      backend.expectNone(`${API}/api/me`);
    });

    it('opens with an old refresh token in storage: no refresh and no sign-in', async () => {
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-stale');
      const harness = await RouterTestingHarness.create();

      await openLink(harness);

      expectCustomerPage(harness);
      backend.expectNone(`${API}/api/auth/refresh`);
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-stale');
    });
  });
  describe('/i/:token and /i/:token/pay, the Customer pages of an Invoice link (5.9-T2)', () => {
    const INVOICE_URL = `${API}/api/public/invoices/${INVOICE_TOKEN}`;

    /** Opens `address` and answers its one read; the request must carry no access token. */
    async function openLink(harness: RouterTestingHarness, address: string): Promise<void> {
      const navigation = harness.navigateByUrl(address);
      // The first open also loads the pages' chunks: wait until the read is sent.
      let requests = backend.match(INVOICE_URL);
      for (let attempt = 0; attempt < 20 && requests.length === 0; attempt++) {
        await settle();
        requests = backend.match(INVOICE_URL);
      }
      expect(requests).toHaveLength(1);
      const [request] = requests;
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush(json(publicInvoice()));
      await navigation;
      await settle();
      harness.detectChanges();
    }

    /** The page is shown on its own: no screen header and no tab bar of the signed-in shell. */
    function expectCustomerPage(harness: RouterTestingHarness, address: string): void {
      const layout = harness.routeNativeElement as HTMLElement;
      expect(TestBed.inject(Router).url).toBe(address);
      expect(layout.localName).toBe('app-customer-invoice-layout');
      expect(inApp(harness)).toBe(false);
      expect(document.querySelector('app-screen-header, app-main-nav')).toBeNull();
      expect(layout.textContent).toContain('Invoice I-0001');
    }

    it.each([`/i/${INVOICE_TOKEN}`, `/i/${INVOICE_TOKEN}/pay`])(
      'opens %s without a session: no guard, no header or tab bar, no Authorization header',
      async (address) => {
        const harness = await RouterTestingHarness.create();

        await openLink(harness, address);

        expectCustomerPage(harness, address);
        backend.expectNone(`${API}/api/auth/refresh`);
      },
    );

    it('opens with a session in storage, still with no Authorization header and no read of /api/me', async () => {
      TestBed.inject(AuthService).setSession(session('a'));
      const harness = await RouterTestingHarness.create();

      await openLink(harness, `/i/${INVOICE_TOKEN}`);

      expectCustomerPage(harness, `/i/${INVOICE_TOKEN}`);
      backend.expectNone(`${API}/api/me`);
    });

    it('opens with an old refresh token in storage: no refresh and no sign-in', async () => {
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-stale');
      const harness = await RouterTestingHarness.create();

      await openLink(harness, `/i/${INVOICE_TOKEN}/pay`);

      expectCustomerPage(harness, `/i/${INVOICE_TOKEN}/pay`);
      backend.expectNone(`${API}/api/auth/refresh`);
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-stale');
    });

    it('opens the Invoice for any other path under the token', async () => {
      const harness = await RouterTestingHarness.create();

      await openLink(harness, `/i/${INVOICE_TOKEN}/other`);

      expectCustomerPage(harness, `/i/${INVOICE_TOKEN}`);
    });

    it.each(['/i', '/i/'])(
      'opens %s as "This link has expired.", never the sign-in screen, with no auth call',
      async (address) => {
        localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-stale');
        const harness = await RouterTestingHarness.create();

        await harness.navigateByUrl(address);
        await settle();
        harness.detectChanges();

        const page = harness.routeNativeElement as HTMLElement;
        expect(TestBed.inject(Router).url).toBe(address);
        expect(page.textContent?.replace(/\s+/g, ' ').trim()).toBe('This link has expired.');
        expect(heading(harness)).toBe('This link has expired.');
        expect(inApp(harness)).toBe(false);
        backend.expectNone(`${API}/api/auth/refresh`);
        backend.expectNone(`${API}/api/me`);
        expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-stale');
      },
    );
  });
});
