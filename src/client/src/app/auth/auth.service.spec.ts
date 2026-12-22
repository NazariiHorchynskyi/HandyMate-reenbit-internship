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
import { DefaultTimeZoneNoticeService } from '../shared/time/default-time-zone-notice.service';
import {
  AuthService,
  REFRESH_LOCK_NAME,
  SIGN_IN_PATH,
  SIGN_OUT_TIMEOUT_MS,
  WEB_LOCKS,
} from './auth.service';
import { REFRESH_TOKEN_KEY, SESSION_ENDED_KEY } from './token-storage';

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
    vi.restoreAllMocks();
    vi.useRealTimers();
    // Spec files can share one localStorage: leave no session behind for the next file.
    localStorage.clear();
  });

  /** Records what the "session ended" marker was at the moment the refresh token was removed. */
  function watchMarkerWhenTokenRemoved(): { marker: string | null } {
    const seen: { marker: string | null } = { marker: 'token not removed' };
    const removeItem = Storage.prototype.removeItem;
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (key === REFRESH_TOKEN_KEY) {
        seen.marker = localStorage.getItem(SESSION_ENDED_KEY);
      }
      removeItem.call(this, key);
    });
    return seen;
  }

  describe('setSession', () => {
    it('keeps the access token in memory and only the refresh token in storage', () => {
      const { auth } = setUp();

      auth.setSession(session('a'));

      expect(auth.getValidAccessToken()).toBe('access-a');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-a');
      expect(JSON.stringify(localStorage)).not.toContain('access-a');
    });

    it('removes the "session ended" marker', () => {
      const { auth } = setUp();
      localStorage.setItem(SESSION_ENDED_KEY, '1');

      auth.setSession(session('a'));

      expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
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

    it('marks the session as ended, before the tokens are cleared, when the server rejects the refresh token', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('a'));
      const seen = watchMarkerWhenTokenRemoved();

      const result = auth.refresh();
      http.expectOne(REFRESH_URL).flush(asBlob({ status: 401 }), {
        status: 401,
        statusText: 'Unauthorized',
      });

      await expect(result).resolves.toBe(false);
      // Another tab reads the marker when the token disappears, so it must already be there.
      expect(seen.marker).not.toBeNull();
      expect(localStorage.getItem(SESSION_ENDED_KEY)).not.toBeNull();
    });

    it('writes no marker when there is no refresh token at all', async () => {
      const { auth } = setUp();

      await expect(auth.refresh()).resolves.toBe(false);

      expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
    });

    it.each([
      ['a network error', 0],
      ['a malformed request', 400],
      ['a refusal from a proxy', 403],
      ['a timeout', 408],
      ['throttling', 429],
      ['a server error', 500],
    ])(
      'writes no marker and keeps the tokens on %s: only a 401 ends the session',
      async (_, status) => {
        const { auth, http } = setUp();
        auth.setSession(session('a'));

        const result = auth.refresh();
        http.expectOne(REFRESH_URL).flush(asBlob({ status }), { status, statusText: 'Error' });

        await expect(result).rejects.toBeDefined();
        expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
        expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-a');
        expect(auth.getValidAccessToken()).not.toBeNull();
      },
    );

    it('reports the session as ended only after a rejection, and not after a new sign-in', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('a'));
      expect(auth.hasSessionEnded()).toBe(false);

      const result = auth.refresh();
      http.expectOne(REFRESH_URL).flush(asBlob({ status: 401 }), {
        status: 401,
        statusText: 'Unauthorized',
      });
      await result;
      expect(auth.hasSessionEnded()).toBe(true);

      auth.setSession(session('b'));
      expect(auth.hasSessionEnded()).toBe(false);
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

  describe('the "Eastern Time is set by default" notice (BUG-040)', () => {
    it('goes when the session ends, so the next user never sees it', () => {
      const { auth } = setUp();
      const notice = TestBed.inject(DefaultTimeZoneNoticeService);
      auth.setSession(session('1'));
      notice.signedUp('Europe/Kyiv');

      auth.clear();

      expect(notice.isDefault('America/New_York')).toBe(false);
    });

    it('goes when another tab signs out', () => {
      const { auth } = setUp();
      const notice = TestBed.inject(DefaultTimeZoneNoticeService);
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      auth.setSession(session('1'));
      notice.signedUp('Europe/Kyiv');

      localStorage.removeItem(REFRESH_TOKEN_KEY);
      window.dispatchEvent(new StorageEvent('storage', { key: REFRESH_TOKEN_KEY }));

      expect(notice.isDefault('America/New_York')).toBe(false);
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

    it('removes the "session ended" marker, before the tokens are cleared, and opens plain P-01', async () => {
      const { auth, http } = setUpSignedIn();
      localStorage.setItem(SESSION_ENDED_KEY, '1');
      const seen = watchMarkerWhenTokenRemoved();

      const result = auth.signOut();
      await settle();
      http.expectOne(SIGN_OUT_URL).flush(null, { status: 204, statusText: 'No Content' });
      await result;

      expect(seen.marker).toBeNull();
      expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
      // Sign-out opens plain P-01: no message.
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

    it("opens P-01 with the reason and this tab's own screen when the other tab left the marker", () => {
      const auth = setUpTab();
      vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue('/more/company?tab=a');
      auth.setSession(session('a'));
      localStorage.setItem(SESSION_ENDED_KEY, '1');

      otherTabChanges(REFRESH_TOKEN_KEY, null);

      expect(auth.getValidAccessToken()).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledOnce();
      expect(navigateByUrl.mock.calls[0][0].toString()).toBe(
        '/sign-in?reason=expired&returnUrl=%2Fmore%2Fcompany%3Ftab%3Da',
      );
      expect(navigateByUrl.mock.calls[0][1]).toEqual({ replaceUrl: true });
    });

    it('opens plain P-01 when the token is removed without the marker (sign-out)', () => {
      const auth = setUpTab();
      vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue('/more');
      auth.setSession(session('a'));

      otherTabChanges(REFRESH_TOKEN_KEY, null);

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
    it('points to plain P-01 without a reason and a screen', () => {
      const { auth } = setUp();

      expect(auth.signInUrlTree().toString()).toBe(SIGN_IN_PATH);
    });

    it('carries the reason and the screen as query parameters', () => {
      const { auth } = setUp();

      expect(auth.signInUrlTree('/more?x=1', 'expired').toString()).toBe(
        '/sign-in?reason=expired&returnUrl=%2Fmore%3Fx%3D1',
      );
    });

    it('carries the screen alone, with no message, when there is no reason', () => {
      const { auth } = setUp();

      expect(auth.signInUrlTree('/more?x=1').toString()).toBe('/sign-in?returnUrl=%2Fmore%3Fx%3D1');
    });

    it('does not remember the home page, with or without a reason', () => {
      const { auth } = setUp();

      expect(auth.signInUrlTree('/').toString()).toBe(SIGN_IN_PATH);
      expect(auth.signInUrlTree('/', 'expired').toString()).toBe('/sign-in?reason=expired');
    });

    it('carries the reason alone when there is no screen', () => {
      const { auth } = setUp();

      expect(auth.signInUrlTree(null, 'expired').toString()).toBe('/sign-in?reason=expired');
    });

    it.each(['//evil.com', 'https://evil.com', '/\\evil.com', '/sign-in', '/sign-up', ''])(
      'leaves out an unsafe screen (%s)',
      (screen) => {
        const { auth } = setUp();

        expect(auth.signInUrlTree(screen, 'expired').toString()).toBe('/sign-in?reason=expired');
      },
    );

    describe('redirectToSignIn', () => {
      let navigateByUrl: ReturnType<typeof vi.spyOn>;

      function setUpOn(url: string): AuthService {
        const { auth } = setUp();
        navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
        vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue(url);
        return auth;
      }

      it('opens P-01 with the reason and the current screen when the session expired', async () => {
        const auth = setUpOn('/more/company?tab=a');
        localStorage.setItem(SESSION_ENDED_KEY, '1');

        await auth.redirectToSignIn();

        expect(navigateByUrl).toHaveBeenCalledOnce();
        expect(navigateByUrl.mock.calls[0][0].toString()).toBe(
          '/sign-in?reason=expired&returnUrl=%2Fmore%2Fcompany%3Ftab%3Da',
        );
      });

      it('opens plain P-01 without the marker', async () => {
        const auth = setUpOn('/more');

        await auth.redirectToSignIn();

        expect(navigateByUrl.mock.calls[0][0].toString()).toBe(SIGN_IN_PATH);
      });
    });
  });

  describe('password reset (Story 1.4)', () => {
    const FORGOT_URL = '/api/auth/forgot-password';
    const CHECK_URL = '/api/auth/reset-password/check';
    const RESET_URL = '/api/auth/reset-password';

    function problem(status: number, code: string): Blob {
      return asBlob({ status, code });
    }

    describe('requestPasswordReset', () => {
      it('sends the email and resolves on 202, without the interceptors', async () => {
        const { auth, http } = setUp();

        const result = auth.requestPasswordReset('provider@example.com');
        const request = http.expectOne(FORGOT_URL);
        expect(request.request.method).toBe('POST');
        expect(JSON.parse(request.request.body as string)).toEqual({
          email: 'provider@example.com',
        });
        request.flush(null, { status: 202, statusText: 'Accepted' });

        await expect(result).resolves.toBeUndefined();
        expect(interceptedRequests).toEqual([]);
      });

      it('rejects with the problem body when the limit is reached', async () => {
        const { auth, http } = setUp();

        const result = auth.requestPasswordReset('provider@example.com');
        http.expectOne(FORGOT_URL).flush(problem(429, 'rate_limit.exceeded'), {
          status: 429,
          statusText: 'Too Many Requests',
        });

        await expect(result).rejects.toMatchObject({ code: 'rate_limit.exceeded' });
      });
    });

    describe('checkResetLink', () => {
      it('resolves true on 204 and sends both values from the link', async () => {
        const { auth, http } = setUp();

        const result = auth.checkResetLink('user-1', 'a+b/c=');
        const request = http.expectOne(CHECK_URL);
        expect(request.request.method).toBe('POST');
        expect(JSON.parse(request.request.body as string)).toEqual({
          userId: 'user-1',
          token: 'a+b/c=',
        });
        request.flush(null, { status: 204, statusText: 'No Content' });

        await expect(result).resolves.toBe(true);
      });

      it('resolves false for auth.reset_link_invalid', async () => {
        const { auth, http } = setUp();

        const result = auth.checkResetLink('user-1', 'token');
        http.expectOne(CHECK_URL).flush(problem(400, 'auth.reset_link_invalid'), {
          status: 400,
          statusText: 'Bad Request',
        });

        await expect(result).resolves.toBe(false);
      });

      it('rejects on any other error, which says nothing about the link', async () => {
        const { auth, http } = setUp();

        const result = auth.checkResetLink('user-1', 'token');
        http.expectOne(CHECK_URL).flush(problem(429, 'rate_limit.exceeded'), {
          status: 429,
          statusText: 'Too Many Requests',
        });

        await expect(result).rejects.toMatchObject({ code: 'rate_limit.exceeded' });
      });
    });

    describe('resetPassword', () => {
      it('sends the link and the new password, and stores the returned session like sign-in', async () => {
        const { auth, http } = setUp();
        localStorage.setItem(SESSION_ENDED_KEY, '1');

        const result = auth.resetPassword('user-1', 'token', 'NewPassword1');
        const request = http.expectOne(RESET_URL);
        expect(request.request.method).toBe('POST');
        expect(JSON.parse(request.request.body as string)).toEqual({
          userId: 'user-1',
          token: 'token',
          newPassword: 'NewPassword1',
        });
        request.flush(asBlob(session('reset')));
        await result;

        expect(auth.getValidAccessToken()).toBe('access-reset');
        expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-reset');
        expect(localStorage.getItem(SESSION_ENDED_KEY)).toBeNull();
        expect(interceptedRequests).toEqual([]);
      });

      it.each([
        [400, 'auth.reset_link_invalid'],
        [400, 'validation.failed'],
      ])('rejects with the problem body (%s %s) and stores nothing', async (status, code) => {
        const { auth, http } = setUp();

        const result = auth.resetPassword('user-1', 'token', 'NewPassword1');
        http.expectOne(RESET_URL).flush(problem(status, code), {
          status,
          statusText: 'Bad Request',
        });

        await expect(result).rejects.toMatchObject({ code });
        expect(auth.getValidAccessToken()).toBeNull();
        expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
      });
    });
  });

  describe('changePassword (Story 1.9)', () => {
    const CHANGE_URL = '/api/auth/change-password';

    function problem(status: number, code: string): Blob {
      return asBlob({ status, code });
    }

    /** Web Locks that run callbacks one after another, as the browser does, and record each lock name. */
    function queuedLocks(names: string[]): LockManager {
      let tail: Promise<unknown> = Promise.resolve();
      return {
        request: ((name: string, callback: () => Promise<unknown>) => {
          names.push(name);
          const run = tail.then(() => callback());
          tail = run.catch(() => undefined);
          return run;
        }) as LockManager['request'],
        query: () => Promise.resolve({}),
      } as LockManager;
    }

    it('sends both passwords with the access token, past the interceptors, and stores the returned session', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('old'));

      const result = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      const request = http.expectOne(CHANGE_URL);
      expect(request.request.method).toBe('POST');
      expect(request.request.headers.get('Authorization')).toBe('Bearer access-old');
      expect(JSON.parse(request.request.body as string)).toEqual({
        currentPassword: 'Password1',
        newPassword: 'NewPassword2',
      });
      request.flush(asBlob(session('changed')));
      await result;

      expect(auth.getValidAccessToken()).toBe('access-changed');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-changed');
      // Inside the refresh lock: an interceptor refresh there would wait for the lock this call holds.
      expect(interceptedRequests).toEqual([]);
    });

    it('refreshes later with the new refresh token, as every tab of this device does', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('old'));
      const change = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      http.expectOne(CHANGE_URL).flush(asBlob(session('changed')));
      await change;

      const refreshed = auth.refresh();
      await settle();
      const request = http.expectOne(REFRESH_URL);
      expect(JSON.parse(request.request.body as string)).toEqual({
        refreshToken: 'refresh-changed',
      });
      request.flush(asBlob(session('next')));

      await expect(refreshed).resolves.toBe(true);
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-next');
    });

    it('with Web Locks, holds the refresh lock until the new session is stored, so a waiting refresh sends the new token', async () => {
      const requestedLocks: string[] = [];
      locks = queuedLocks(requestedLocks);
      const { auth, http } = setUp();
      auth.setSession(session('old'));

      const change = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      const changeRequest = http.expectOne(CHANGE_URL);

      // A refresh (here or in another tab) during the change waits for the lock instead of sending the old token.
      const refreshed = auth.refresh();
      await settle();
      http.expectNone(REFRESH_URL);

      changeRequest.flush(asBlob(session('changed')));
      await change;
      await settle();
      const refreshRequest = http.expectOne(REFRESH_URL);
      expect(JSON.parse(refreshRequest.request.body as string)).toEqual({
        refreshToken: 'refresh-changed',
      });
      refreshRequest.flush(asBlob(session('next')));

      await expect(refreshed).resolves.toBe(true);
      expect(requestedLocks).toEqual([REFRESH_LOCK_NAME, REFRESH_LOCK_NAME]);
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-next');
    });

    it("waits for this tab's refresh, then sends the new access token", async () => {
      const { auth, http } = setUp();
      auth.setSession(session('old'));

      const refreshed = auth.refresh();
      const change = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      http.expectNone(CHANGE_URL);
      http.expectOne(REFRESH_URL).flush(asBlob(session('new')));
      await refreshed;
      await settle();

      const request = http.expectOne(CHANGE_URL);
      expect(request.request.headers.get('Authorization')).toBe('Bearer access-new');
      request.flush(asBlob(session('changed')));
      await change;
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-changed');
    });

    it('refreshes an expired access token before the change, outside the lock', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('old', 0));

      const change = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      http.expectOne(REFRESH_URL).flush(asBlob(session('new')));
      await settle();

      const request = http.expectOne(CHANGE_URL);
      expect(request.request.headers.get('Authorization')).toBe('Bearer access-new');
      request.flush(asBlob(session('changed')));
      await change;
    });

    it('when the session has ended, opens P-01 as expired, sends no change and rejects with 401', async () => {
      const { auth, http } = setUp();
      const navigateByUrl = vi
        .spyOn(TestBed.inject(Router), 'navigateByUrl')
        .mockResolvedValue(true);
      auth.setSession(session('old', 0));

      const change = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      http.expectOne(REFRESH_URL).flush(problem(401, 'auth.refresh_token_invalid'), {
        status: 401,
        statusText: 'Unauthorized',
      });

      await expect(change).rejects.toMatchObject({ status: 401 });
      http.expectNone(CHANGE_URL);
      expect(navigateByUrl).toHaveBeenCalledTimes(1);
      expect(String(navigateByUrl.mock.calls[0][0])).toContain('reason=expired');
    });

    it('when another device ended the session, refreshes after the 401, opens P-01 as expired once and rejects', async () => {
      // BUG-025: the access token has time left here, but the server already rejects it. With Web Locks, so a refresh
      // inside the lock that the change holds would hang this test.
      locks = queuedLocks([]);
      const { auth, http } = setUp();
      const navigateByUrl = vi
        .spyOn(TestBed.inject(Router), 'navigateByUrl')
        .mockResolvedValue(true);
      auth.setSession(session('old'));

      const change = auth.changePassword('Password1', 'NewPassword2');
      const rejected = expect(change).rejects.toMatchObject({ code: 'auth.unauthorized' });
      await settle();
      http.expectOne(CHANGE_URL).flush(problem(401, 'auth.unauthorized'), {
        status: 401,
        statusText: 'Unauthorized',
      });
      await settle();
      http.expectOne(REFRESH_URL).flush(problem(401, 'auth.refresh_token_invalid'), {
        status: 401,
        statusText: 'Unauthorized',
      });

      await rejected;
      expect(auth.getValidAccessToken()).toBeNull();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledTimes(1);
      expect(String(navigateByUrl.mock.calls[0][0])).toContain('reason=expired');
    });

    it('rejects an answer without a session and keeps the stored token', async () => {
      const { auth, http } = setUp();
      auth.setSession(session('old'));

      const change = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      http.expectOne(CHANGE_URL).flush(new Blob([''], { type: 'application/json' }));

      await expect(change).rejects.toThrow();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-old');
    });

    it.each([
      [400, 'validation.failed'],
      [429, 'rate_limit.exceeded'],
    ])('rejects with the problem body (%s %s) and keeps the session', async (status, code) => {
      const { auth, http } = setUp();
      auth.setSession(session('old'));

      const result = auth.changePassword('Password1', 'NewPassword2');
      await settle();
      http.expectOne(CHANGE_URL).flush(problem(status, code), { status, statusText: 'Error' });

      await expect(result).rejects.toMatchObject({ code });
      expect(auth.getValidAccessToken()).toBe('access-old');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-old');
    });
  });
});
