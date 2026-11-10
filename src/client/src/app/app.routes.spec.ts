import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL, AuthSessionResponse } from './api/generated/api-client';
import { routes } from './app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { AuthService, WEB_LOCKS } from './auth/auth.service';
import { REFRESH_TOKEN_KEY } from './auth/token-storage';
import { PROVIDER_ROUTES, firstTabUrl } from './layout/provider-shell/provider-routes';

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

/** Answers the GET /api/me that the signed-in shell sends when it starts (the banner has its own tests). */
async function answerMe(backend: HttpTestingController): Promise<void> {
  await settle();
  for (const request of backend.match(`${API}/api/me`)) {
    request.flush(
      new Blob([JSON.stringify({ email: 'a@example.com', emailVerified: true })], {
        type: 'application/json',
      }),
    );
  }
  await settle();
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
    backend.verify();
    vi.useRealTimers();
  });

  /** True when the signed-in app (the provider shell) is shown, whichever tab is open. */
  function inApp(harness: RouterTestingHarness): boolean {
    return (harness.routeNativeElement as HTMLElement | null)?.localName === 'app-provider-shell';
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

    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(heading(harness)).toBe('Sign in');
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    backend.expectNone(`${API}/api/auth/refresh`);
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
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('sends unknown URLs to the home page (and so to P-01 when signed out)', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/no-such-page');

    expect(TestBed.inject(Router).url).toBe('/sign-in');
  });
});
