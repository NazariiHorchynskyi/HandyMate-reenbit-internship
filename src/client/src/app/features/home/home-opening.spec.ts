import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL, AuthSessionResponse, HomeResponse } from '../../api/generated/api-client';
import { routes } from '../../app.routes';
import { authInterceptor } from '../../auth/auth.interceptor';
import { AuthService, WEB_LOCKS } from '../../auth/auth.service';

/*
 * Opening on Home (Design Note 3.8-T2 tests, section 4.1): a signed-in Provider lands on `/home`, the first tab, and
 * Home is the current page in the bar. The app's real routes and shell, as `app.routes.spec.ts`, whose setup is copied
 * here so its tests (which still expect Jobs first, and change with the build) are left as they are.
 *
 * Red by design until the build: `/` still opens `/jobs`.
 */

const API = 'http://api.test';
const NOW = Date.parse('2026-11-23T15:00:00Z');
const HOUR = 60 * 60 * 1000;

const HOME: HomeResponse = {
  today: '2026-11-23',
  businessName: 'Green Lawn Care',
  hasJobs: false,
  visits: [],
};

function session(): AuthSessionResponse {
  return {
    accessToken: 'access-a',
    accessTokenExpiresAt: new Date(NOW + HOUR).toISOString(),
    refreshToken: 'refresh-a',
    refreshTokenExpiresAt: new Date(NOW + 7 * 24 * HOUR).toISOString(),
  };
}

function json(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('Opening on Home', () => {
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
    vi.useRealTimers();
    localStorage.clear();
  });

  /** Answers what the shell and the first screen ask for: `/api/me`, then `/api/home`. */
  async function answer(): Promise<void> {
    await settle();
    for (const request of backend.match(`${API}/api/me`)) {
      request.flush(
        json({
          email: 'owner@example.com',
          emailVerified: true,
          providerId: 'p-1',
          timeZoneId: 'America/Chicago',
        }),
      );
    }
    await settle();
    for (const request of backend.match(`${API}/api/home`)) {
      request.flush(json(HOME));
    }
    await settle();
  }

  it('opens / on Home, with the tabs Home, Jobs, Add job, Customers, More and Home current', async () => {
    TestBed.inject(AuthService).setSession(session());
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');
    await answer();

    const shell = harness.routeNativeElement as HTMLElement;
    const items = [...shell.querySelectorAll<HTMLElement>('app-main-nav a, app-main-nav button')];
    expect(TestBed.inject(Router).url).toBe('/home');
    expect(items.map((item) => item.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Home',
      'Jobs',
      'Add job',
      'Customers',
      'More',
    ]);
    expect(items[0].getAttribute('aria-current')).toBe('page');
  });
});
