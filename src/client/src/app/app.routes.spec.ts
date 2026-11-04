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

const API = 'http://api.test';
const NOW = Date.parse('2026-11-04T12:00:00Z');
const HOUR = 60 * 60 * 1000;

function session(name: string): AuthSessionResponse {
  return {
    accessToken: `access-${name}`,
    accessTokenExpiresAt: new Date(NOW + HOUR).toISOString(),
    refreshToken: `refresh-${name}`,
    refreshTokenExpiresAt: new Date(NOW + 7 * 24 * HOUR).toISOString(),
  };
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

    expect(TestBed.inject(Router).url).toBe('/more');
    expect(heading(harness)).toBe('More');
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

    expect(TestBed.inject(Router).url).toBe('/more');
    expect(heading(harness)).toBe('More');
  });

  it('sends unknown URLs to the home page (and so to P-01 when signed out)', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/no-such-page');

    expect(TestBed.inject(Router).url).toBe('/sign-in');
  });
});
