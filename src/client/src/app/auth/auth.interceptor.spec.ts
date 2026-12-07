import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, AuthSessionResponse } from '../api/generated/api-client';
import { authInterceptor } from './auth.interceptor';
import { AuthService, SIGN_IN_PATH, WEB_LOCKS } from './auth.service';
import { REFRESH_TOKEN_KEY, SESSION_ENDED_KEY } from './token-storage';

const API = 'http://api.test';
const JOBS_URL = `${API}/api/jobs`;
const REFRESH_URL = `${API}/api/auth/refresh`;
const NOW = Date.parse('2026-11-04T12:00:00Z');
const HOUR = 60 * 60 * 1000;

function session(name: string, accessTokenLifetimeMs = HOUR): AuthSessionResponse {
  return {
    accessToken: `access-${name}`,
    accessTokenExpiresAt: new Date(NOW + accessTokenLifetimeMs).toISOString(),
    refreshToken: `refresh-${name}`,
    refreshTokenExpiresAt: new Date(NOW + 7 * 24 * HOUR).toISOString(),
  };
}

function asBlob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

const UNAUTHORIZED = { status: 401, statusText: 'Unauthorized' };
const EXPIRED_ON_COMPANY = `${SIGN_IN_PATH}?reason=expired&returnUrl=%2Fmore%2Fcompany%3Ftab%3Da`;

/** Lets promises and the generated client's blob reading run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;
  let navigateByUrl: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: WEB_LOCKS, useValue: null },
      ],
    });

    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    // Where the user is when a request finds the session ended.
    vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue('/more/company?tab=a');
  });

  afterEach(() => {
    backend.verify();
    vi.useRealTimers();
    // Spec files can share one localStorage: leave no session behind for the next file.
    localStorage.clear();
  });

  function getJobs(): Promise<unknown> {
    return firstValueFrom(http.get(JOBS_URL));
  }

  async function expectRefresh(): Promise<ReturnType<HttpTestingController['expectOne']>> {
    await settle();
    return backend.expectOne(REFRESH_URL);
  }

  async function expectJobsWith(
    token: string | null,
  ): Promise<ReturnType<HttpTestingController['expectOne']>> {
    await settle();
    const request = backend.expectOne(JOBS_URL);
    expect(request.request.headers.get('Authorization')).toBe(
      token === null ? null : `Bearer ${token}`,
    );
    return request;
  }

  it('adds the access token to API requests', async () => {
    auth.setSession(session('a'));

    const result = getJobs();
    (await expectJobsWith('access-a')).flush({ jobs: [] });

    await expect(result).resolves.toEqual({ jobs: [] });
  });

  it('sends requests untouched when signed out', async () => {
    const result = getJobs();
    (await expectJobsWith(null)).flush({});

    await result;
  });

  it.each([
    'https://other-site.test/api/jobs',
    `${API}/not-api/jobs`,
    `${API}/api/auth/sign-in`,
    `${API}/api/auth/sign-up`,
    `${API}/api/auth/sign-out`,
    // The page a confirmation link opens, often without a session.
    `${API}/api/auth/confirm-email`,
    `${API}/api/auth/resend-confirmation-by-link`,
  ])('does not add the token to %s', async (url) => {
    auth.setSession(session('a'));

    const result = firstValueFrom(http.post(url, {}));
    await settle();
    const request = backend.expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});

    await result;
  });

  it.each([
    `${API}/api/public/estimates/q7Lm2Xv9TzR4kWb8Nc1PdA`,
    `${API}/api/public/estimates/q7Lm2Xv9TzR4kWb8Nc1PdA/version`,
  ])('does not add the token to the public call %s (the Customer page, 4.7-T2)', async (url) => {
    auth.setSession(session('a'));

    const result = firstValueFrom(http.get(url));
    await settle();
    const request = backend.expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});

    await result;
  });

  it('leaves a public call untouched with an old session: no refresh and no sign-in, even on 401 (4.7-T2)', async () => {
    auth.setSession(session('old', -1));
    const url = `${API}/api/public/estimates/q7Lm2Xv9TzR4kWb8Nc1PdA`;

    const result = firstValueFrom(http.get(url));
    await settle();
    const request = backend.expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(null, UNAUTHORIZED);

    await expect(result).rejects.toMatchObject({ status: 401 });
    await settle();
    backend.expectNone(REFRESH_URL);
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-old');
  });

  it.each([
    ['post', `${API}/api/auth/resend-confirmation`],
    ['get', `${API}/api/me`],
  ])('adds the token to the %s call to %s (authorized endpoints)', async (method, url) => {
    auth.setSession(session('a'));

    const result = firstValueFrom(
      http.request(method, url, { body: method === 'post' ? {} : undefined }),
    );
    await settle();
    const request = backend.expectOne(url);
    expect(request.request.headers.get('Authorization')).toBe('Bearer access-a');
    request.flush({});

    await result;
  });

  it('refreshes first when the access token is already expired', async () => {
    auth.setSession(session('old', -1));

    const result = getJobs();
    (await expectRefresh()).flush(asBlob(session('new')));
    (await expectJobsWith('access-new')).flush({});

    await result;
  });

  it('on 401 refreshes once and repeats the request with the new token', async () => {
    auth.setSession(session('old'));

    const result = getJobs();
    (await expectJobsWith('access-old')).flush(null, UNAUTHORIZED);
    (await expectRefresh()).flush(asBlob(session('new')));
    (await expectJobsWith('access-new')).flush({ jobs: [1] });

    await expect(result).resolves.toEqual({ jobs: [1] });
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-new');
  });

  it('lets parallel requests that get 401 wait for one refresh', async () => {
    auth.setSession(session('old'));

    const results = [getJobs(), getJobs(), getJobs()];
    await settle();
    backend.match(JOBS_URL).forEach((request) => request.flush(null, UNAUTHORIZED));
    (await expectRefresh()).flush(asBlob(session('new')));
    await settle();
    const retries = backend.match(JOBS_URL);

    expect(retries).toHaveLength(3);
    retries.forEach((request) => {
      expect(request.request.headers.get('Authorization')).toBe('Bearer access-new');
      request.flush({});
    });
    await Promise.all(results);
  });

  it('returns a second 401 to the caller without another refresh', async () => {
    auth.setSession(session('old'));

    const result = getJobs();
    (await expectJobsWith('access-old')).flush(null, UNAUTHORIZED);
    (await expectRefresh()).flush(asBlob(session('new')));
    (await expectJobsWith('access-new')).flush(null, UNAUTHORIZED);

    await expect(result).rejects.toMatchObject({ status: 401 });
    await settle();
    backend.expectNone(REFRESH_URL);
  });

  it('opens P-01 and clears the session when the refresh token is rejected', async () => {
    auth.setSession(session('old'));

    const result = getJobs();
    (await expectJobsWith('access-old')).flush(null, UNAUTHORIZED);
    (await expectRefresh()).flush(
      asBlob({ status: 401, code: 'auth.refresh_token_invalid' }),
      UNAUTHORIZED,
    );

    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpErrorResponse);
    expect((error as HttpErrorResponse).status).toBe(401);
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(auth.getValidAccessToken()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledOnce();
    expect(navigateByUrl.mock.calls[0][0].toString()).toBe(EXPIRED_ON_COMPANY);
    expect(localStorage.getItem(SESSION_ENDED_KEY)).not.toBeNull();
  });

  it('opens P-01 when an expired token cannot be refreshed, and still sends the request without it', async () => {
    auth.setSession(session('old', -1));

    const result = getJobs();
    (await expectRefresh()).flush(asBlob({ status: 401 }), UNAUTHORIZED);
    (await expectJobsWith(null)).flush(null, UNAUTHORIZED);

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(navigateByUrl).toHaveBeenCalledOnce();
    expect(navigateByUrl.mock.calls[0][0].toString()).toBe(EXPIRED_ON_COMPANY);
  });

  it('keeps the session and does not open P-01 when the refresh fails on the network', async () => {
    auth.setSession(session('old'));

    const result = getJobs();
    (await expectJobsWith('access-old')).flush(null, UNAUTHORIZED);
    (await expectRefresh()).error(new ProgressEvent('error'), { status: 0 });

    await expect(result).rejects.toBeDefined();
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-old');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it.each([403, 404, 500])('does not refresh on %s', async (status) => {
    auth.setSession(session('a'));

    const result = getJobs();
    (await expectJobsWith('access-a')).flush(null, { status, statusText: 'Error' });

    await expect(result).rejects.toMatchObject({ status });
    await settle();
    backend.expectNone(REFRESH_URL);
  });

  it('uses the refreshed token even when the device clock calls it expired', async () => {
    // The phone clock is 2 hours ahead: every token from the server looks expired here.
    vi.setSystemTime(NOW + 2 * HOUR);
    auth.setSession(session('old'));

    const result = getJobs();
    (await expectRefresh()).flush(asBlob(session('new')));
    (await expectJobsWith('access-new')).flush({});

    await result;
  });
});
