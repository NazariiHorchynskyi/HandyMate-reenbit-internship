import {
  HttpInterceptorFn,
  HttpRequest,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL, AuthSessionResponse } from '../api/generated/api-client';
import {
  AuthService,
  REFRESH_LOCK_NAME,
  SIGN_IN_PATH,
  SIGN_OUT_TIMEOUT_MS,
  WEB_LOCKS,
} from './auth.service';
import { REFRESH_TOKEN_KEY } from './token-storage';

const NOW = Date.parse('2026-11-04T12:00:00Z');
const REFRESH_URL = '/api/auth/refresh';
const SIGN_OUT_URL = '/api/auth/sign-out';

function session(name: string, accessTokenLifetimeMs = 60 * 60 * 1000): AuthSessionResponse {
  return {
    accessToken: `access-${name}`,
    accessTokenExpiresAt: new Date(NOW + accessTokenLifetimeMs).toISOString(),
    refreshToken: `refresh-${name}`,
    refreshTokenExpiresAt: new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

function asBlob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

/** Lets the generated client read the response blob (it does that asynchronously). */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('AuthService', () => {
  let interceptedRequests: HttpRequest<unknown>[];
  let locks: LockManager | null;

  function setUp(): { auth: AuthService; http: HttpTestingController } {
    const recordingInterceptor: HttpInterceptorFn = (request, next) => {
      interceptedRequests.push(request);
      return next(request);
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([recordingInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '' },
        { provide: WEB_LOCKS, useFactory: () => locks },
      ],
    });

    return { auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController) };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    localStorage.clear();
    interceptedRequests = [];
    locks = null;
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  describe('setSession', () => {
    it('keeps the access token in memory and only the refresh token in storage', () => {
      const { auth } = setUp();

      auth.setSession(session('a'));

      expect(auth.getValidAccessToken()).toBe('access-a');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-a');
      expect(JSON.stringify(localStorage)).not.toContain('access-a');
    });
  });

  describe('getValidAccessToken', () => {
    it('is null without a session', () => {
      const { auth } = setUp();

      expect(auth.getValidAccessToken()).toBeNull();
    });

    it('is null within 30 seconds of the expiry', () => {
      const { auth } = setUp();
      auth.setSession(session('a', 60 * 60 * 1000));

      vi.setSystemTime(NOW + 60 * 60 * 1000 - 31_000);
      expect(auth.getValidAccessToken()).toBe('access-a');

      vi.setSystemTime(NOW + 60 * 60 * 1000 - 30_000);
      expect(auth.getValidAccessToken()).toBeNull();
    });
  });

  describe('refresh', () => {
    it('exchanges the stored refresh token for a new pair', async () => {
      const { auth, http } = setUp();
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');

      const result = auth.refresh();
      const request = http.expectOne(REFRESH_URL);
      expect(request.request.method).toBe('POST');
      expect(JSON.parse(request.request.body as string)).toEqual({ refreshToken: 'refresh-old' });
      request.flush(asBlob(session('new')));

      await expect(result).resolves.toBe(true);
      expect(auth.getValidAccessToken()).toBe('access-new');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-new');
    });

    it('does not pass through the HTTP interceptors', async () => {
      const { auth, http } = setUp();
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');

      const result = auth.refresh();
      http.expectOne(REFRESH_URL).flush(asBlob(session('new')));
      await result;

      expect(interceptedRequests).toEqual([]);
    });

    it('sends one request for parallel callers', async () => {
      const { auth, http } = setUp();
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');

      const results = [auth.refresh(), auth.refresh(), auth.refresh()];
      http.expectOne(REFRESH_URL).flush(asBlob(session('new')));

      await expect(Promise.all(results)).resolves.toEqual([true, true, true]);
    });

    it('starts a new request after the previous one finished', async () => {
      const { auth, http } = setUp();
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');

      const first = auth.refresh();
      http.expectOne(REFRESH_URL).flush(asBlob(session('second')));
      await first;
      const second = auth.refresh();
      const request = http.expectOne(REFRESH_URL);

      expect(JSON.parse(request.request.body as string)).toEqual({
        refreshToken: 'refresh-second',
      });
      request.flush(asBlob(session('third')));
      await second;
    });

    it('resolves false without a request when no refresh token is stored', async () => {
      const { auth } = setUp();

      await expect(auth.refresh()).resolves.toBe(false);
    });

    it('resolves false and clears the tokens when the server rejects the refresh token', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('a'));

      const result = auth.refresh();
      http
        .expectOne(REFRESH_URL)
        .flush(asBlob({ status: 401, code: 'auth.refresh_token_invalid' }), {
          status: 401,
          statusText: 'Unauthorized',
        });

      await expect(result).resolves.toBe(false);
      expect(auth.getValidAccessToken()).toBeNull();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    });

    it('rejects and keeps the tokens on a network error', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('a'));

      const result = auth.refresh();
      http.expectOne(REFRESH_URL).error(new ProgressEvent('error'), { status: 0 });

      await expect(result).rejects.toBeDefined();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-a');
    });

    it('rejects and keeps the tokens on a server error', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('a'));

      const result = auth.refresh();
      http.expectOne(REFRESH_URL).flush(asBlob({ status: 500, code: 'server.unexpected' }), {
        status: 500,
        statusText: 'Error',
      });

      await expect(result).rejects.toBeDefined();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-a');
    });

    it('without Web Locks, retries once with a token another tab stored meanwhile', async () => {
      const { auth, http } = setUp();
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');

      const result = auth.refresh();
      const first = http.expectOne(REFRESH_URL);
      // Another tab used refresh-old first and stored its new token.
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-from-other-tab');
      first.flush(asBlob({ status: 401, code: 'auth.refresh_token_invalid' }), {
        status: 401,
        statusText: 'Unauthorized',
      });
      await settle();
      const second = http.expectOne(REFRESH_URL);
      expect(JSON.parse(second.request.body as string)).toEqual({
        refreshToken: 'refresh-from-other-tab',
      });
      second.flush(asBlob(session('new')));

      await expect(result).resolves.toBe(true);
    });

    it('with Web Locks, refreshes inside the lock and reads the token there', async () => {
      const requestedLocks: string[] = [];
      locks = {
        request: (async (name: string, callback: () => Promise<boolean>) => {
          requestedLocks.push(name);
          // While this tab waited for the lock, another tab refreshed and stored its new token.
          localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-from-other-tab');
          return callback();
        }) as LockManager['request'],
        query: () => Promise.resolve({}),
      } as LockManager;
      const { auth, http } = setUp();
      localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old');

      const result = auth.refresh();
      await settle();
      const request = http.expectOne(REFRESH_URL);

      expect(requestedLocks).toEqual([REFRESH_LOCK_NAME]);
      expect(JSON.parse(request.request.body as string)).toEqual({
        refreshToken: 'refresh-from-other-tab',
      });
      request.flush(asBlob(session('new')));
      await expect(result).resolves.toBe(true);
    });
  });

  describe('signOut', () => {
    let navigateByUrl: ReturnType<typeof vi.spyOn>;

    function setUpSignedIn(): { auth: AuthService; http: HttpTestingController } {
      const result = setUp();
      navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      result.auth.setSession(session('a'));
      return result;
    }

    function expectSignedOut(auth: AuthService): void {
      expect(auth.getValidAccessToken()).toBeNull();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(SIGN_IN_PATH, { replaceUrl: true });
    }

    it('revokes the stored refresh token on the server, then clears the tokens and opens P-01', async () => {
      const { auth, http } = setUpSignedIn();

      const result = auth.signOut();
      await settle();
      const request = http.expectOne(SIGN_OUT_URL);
      expect(request.request.method).toBe('POST');
      expect(JSON.parse(request.request.body as string)).toEqual({ refreshToken: 'refresh-a' });
      // Not cleared before the server has answered: the token is still needed for the request.
      expect(navigateByUrl).not.toHaveBeenCalled();
      request.flush(null, { status: 204, statusText: 'No Content' });

      await result;
      expectSignedOut(auth);
    });

    it('does not pass through the HTTP interceptors', async () => {
      const { auth, http } = setUpSignedIn();

      const result = auth.signOut();
      await settle();
      http.expectOne(SIGN_OUT_URL).flush(null, { status: 204, statusText: 'No Content' });
      await result;

      expect(interceptedRequests).toEqual([]);
    });

    it('signs out on this device when the server cannot be reached', async () => {
      const { auth, http } = setUpSignedIn();

      const result = auth.signOut();
      await settle();
      http.expectOne(SIGN_OUT_URL).error(new ProgressEvent('error'), { status: 0 });

      await result;
      expectSignedOut(auth);
    });

    it('signs out on this device when the server answers with an error', async () => {
      const { auth, http } = setUpSignedIn();

      const result = auth.signOut();
      await settle();
      http.expectOne(SIGN_OUT_URL).flush(asBlob({ status: 500, code: 'server.unexpected' }), {
        status: 500,
        statusText: 'Error',
      });

      await result;
      expectSignedOut(auth);
    });

    it('stops waiting for the server after the timeout and signs out on this device', async () => {
      // RxJS `timeout` schedules with setInterval.
      vi.useFakeTimers({
        toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
      });
      const { auth, http } = setUpSignedIn();

      const result = auth.signOut();
      await vi.advanceTimersByTimeAsync(0);
      const request = http.expectOne(SIGN_OUT_URL);
      await vi.advanceTimersByTimeAsync(SIGN_OUT_TIMEOUT_MS - 1);
      expect(navigateByUrl).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);

      await result;
      expect(request.cancelled).toBe(true);
      expectSignedOut(auth);
    });

    it('does not call the server when no refresh token is stored', async () => {
      const { auth } = setUpSignedIn();
      localStorage.removeItem(REFRESH_TOKEN_KEY);

      await auth.signOut();

      expectSignedOut(auth);
    });

    it('sends one request for a double click', async () => {
      const { auth, http } = setUpSignedIn();

      const results = [auth.signOut(), auth.signOut()];
      await settle();
      http.expectOne(SIGN_OUT_URL).flush(null, { status: 204, statusText: 'No Content' });

      await Promise.all(results);
      expectSignedOut(auth);
    });

    it('waits for a refresh in progress and revokes the token it stored', async () => {
      const { auth, http } = setUpSignedIn();

      const refresh = auth.refresh();
      const signOut = auth.signOut();
      await settle();
      // The refresh answers after the click: its new token must not survive the sign-out.
      http.expectOne(REFRESH_URL).flush(asBlob(session('new')));
      await refresh;
      await settle();
      const request = http.expectOne(SIGN_OUT_URL);
      expect(JSON.parse(request.request.body as string)).toEqual({ refreshToken: 'refresh-new' });
      request.flush(null, { status: 204, statusText: 'No Content' });

      await signOut;
      expectSignedOut(auth);
    });

    it('with Web Locks, revokes and clears inside the refresh lock', async () => {
      const requestedLocks: string[] = [];
      locks = {
        request: (async (name: string, callback: () => Promise<void>) => {
          requestedLocks.push(name);
          // While this tab waited for the lock, another tab refreshed and stored its new token.
          localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-from-other-tab');
          return callback();
        }) as LockManager['request'],
        query: () => Promise.resolve({}),
      } as LockManager;
      const { auth, http } = setUpSignedIn();

      const result = auth.signOut();
      await settle();
      const request = http.expectOne(SIGN_OUT_URL);

      expect(requestedLocks).toEqual([REFRESH_LOCK_NAME]);
      expect(JSON.parse(request.request.body as string)).toEqual({
        refreshToken: 'refresh-from-other-tab',
      });
      request.flush(null, { status: 204, statusText: 'No Content' });
      await result;
      expectSignedOut(auth);
    });
  });

  describe('sign-out in another tab', () => {
    let navigateByUrl: ReturnType<typeof vi.spyOn>;

    function setUpTab(): AuthService {
      const { auth } = setUp();
      navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      return auth;
    }

    /** What the browser does in this tab when another tab changes `localStorage`. */
    function otherTabChanges(key: string | null, newValue: string | null): void {
      if (key === null) {
        localStorage.clear();
      } else if (newValue === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, newValue);
      }
      window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
    }

    it('forgets the access token and opens P-01 when the refresh token is removed', () => {
      const auth = setUpTab();
      auth.setSession(session('a'));

      otherTabChanges(REFRESH_TOKEN_KEY, null);

      expect(auth.getValidAccessToken()).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(SIGN_IN_PATH, { replaceUrl: true });
    });

    it('also signs out when another tab clears all of storage', () => {
      const auth = setUpTab();
      auth.setSession(session('a'));

      otherTabChanges(null, null);

      expect(auth.getValidAccessToken()).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledOnce();
    });

    it('keeps the session when another tab stores a refreshed token', () => {
      const auth = setUpTab();
      auth.setSession(session('a'));

      otherTabChanges(REFRESH_TOKEN_KEY, 'refresh-from-other-tab');

      expect(auth.getValidAccessToken()).toBe('access-a');
      expect(navigateByUrl).not.toHaveBeenCalled();
    });

    it('ignores other keys', () => {
      const auth = setUpTab();
      auth.setSession(session('a'));

      otherTabChanges('something.else', null);

      expect(auth.getValidAccessToken()).toBe('access-a');
      expect(navigateByUrl).not.toHaveBeenCalled();
    });

    it('does not navigate a tab that was not signed in', () => {
      setUpTab();

      otherTabChanges(REFRESH_TOKEN_KEY, null);

      expect(navigateByUrl).not.toHaveBeenCalled();
    });

    it('stops listening when the service is destroyed', () => {
      const auth = setUpTab();
      auth.setSession(session('a'));
      TestBed.resetTestingModule();
      // A fresh module for afterEach; its new service has no session, so it would not navigate either.
      setUp();

      otherTabChanges(REFRESH_TOKEN_KEY, null);

      expect(navigateByUrl).not.toHaveBeenCalled();
    });
  });

  describe('sign-in redirect', () => {
    it('points to P-01', () => {
      const { auth } = setUp();

      expect(auth.signInUrlTree().toString()).toBe(SIGN_IN_PATH);
    });
  });
});
