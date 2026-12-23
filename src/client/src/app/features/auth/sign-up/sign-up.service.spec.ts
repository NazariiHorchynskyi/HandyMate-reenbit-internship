import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, Subject, throwError } from 'rxjs';
import type { Mock, MockInstance } from 'vitest';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  AuthClient,
  AuthSessionResponse,
  SignUpRequest,
} from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';
import { DefaultTimeZoneNoticeService } from '../../../shared/time/default-time-zone-notice.service';
import { AFTER_SIGN_UP_PATH, SignUpService, browserTimeZone } from './sign-up.service';

const RESPONSE: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: '2026-11-05T13:00:00Z',
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: '2026-11-12T12:00:00Z',
};

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('SignUpService', () => {
  let signUp: Mock<(request: SignUpRequest) => Observable<AuthSessionResponse>>;
  let response: Subject<AuthSessionResponse>;
  let setSession: Mock<AuthService['setSession']>;
  let navigateByUrl: MockInstance<Router['navigateByUrl']>;
  let service: SignUpService;

  beforeEach(() => {
    response = new Subject<AuthSessionResponse>();
    signUp = vi.fn<(request: SignUpRequest) => Observable<AuthSessionResponse>>(() => response);
    setSession = vi.fn<AuthService['setSession']>();

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthClient, useValue: { signUp } },
        // A stub: these tests check what sign-up hands over; AuthService has its own tests.
        { provide: AuthService, useValue: { setSession } },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service = TestBed.inject(SignUpService);
  });

  function respond(value: AuthSessionResponse = RESPONSE) {
    response.next(value);
    response.complete();
  }

  it('sends one request with the email, the password and the browser time zone', async () => {
    const result = service.signUp('frank@x.com', 'Abcdefg1');
    respond();
    await result;

    expect(signUp).toHaveBeenCalledTimes(1);
    expect(signUp).toHaveBeenCalledWith({
      email: 'frank@x.com',
      password: 'Abcdefg1',
      timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it('stores the session through AuthService, then goes to P-02 onboarding in place of sign-up', async () => {
    const result = service.signUp('frank@x.com', 'Abcdefg1');
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(setSession).toHaveBeenCalledExactlyOnceWith(RESPONSE);
    expect(navigateByUrl).toHaveBeenCalledWith(AFTER_SIGN_UP_PATH, { replaceUrl: true });
    expect(AFTER_SIGN_UP_PATH).toBe('/onboarding');
    // The guard on /onboarding reads the session, so it must be stored before the navigation starts.
    expect(setSession.mock.invocationCallOrder[0]).toBeLessThan(
      navigateByUrl.mock.invocationCallOrder[0],
    );
  });

  describe('the "Eastern Time is set by default" notice (BUG-040)', () => {
    function browserReports(timeZone: string): void {
      const options = Intl.DateTimeFormat().resolvedOptions();
      vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
        ...options,
        timeZone,
      });
    }

    afterEach(() => vi.restoreAllMocks());

    it.each([
      ['Europe/Kyiv', true],
      ['', true],
      // The server should have stored Central: Eastern means it could not match the zone.
      ['America/Chicago', true],
      ['America/Detroit', false],
      ['America/New_York', false],
    ])(
      'after a sign-up in the browser zone %j, a stored Eastern is a default: %s',
      async (timeZone, shown) => {
        browserReports(timeZone);
        const result = service.signUp('frank@x.com', 'Abcdefg1');
        respond();
        await result;

        expect(TestBed.inject(DefaultTimeZoneNoticeService).isDefault('America/New_York')).toBe(
          shown,
        );
      },
    );

    it('is not there when the sign-up fails', async () => {
      browserReports('Europe/Kyiv');
      signUp.mockReturnValue(throwError(() => problem(400, 'auth.sign_up_failed')));
      await service.signUp('taken@x.com', 'Abcdefg1');

      expect(TestBed.inject(DefaultTimeZoneNoticeService).isDefault('America/New_York')).toBe(
        false,
      );
    });
  });

  it('is busy while the request is on its way and sends only one at a time', async () => {
    const first = service.signUp('frank@x.com', 'Abcdefg1');

    expect(service.submitting()).toBe(true);
    await expect(service.signUp('frank@x.com', 'Abcdefg1')).resolves.toEqual({ kind: 'busy' });
    expect(signUp).toHaveBeenCalledTimes(1);

    respond();
    await first;
    expect(service.submitting()).toBe(false);
  });

  it('stays busy until the page after sign-up is shown', async () => {
    let finishNavigation!: (value: boolean) => void;
    navigateByUrl.mockReturnValue(
      new Promise<boolean>((resolve) => {
        finishNavigation = resolve;
      }),
    );

    const first = service.signUp('frank@x.com', 'Abcdefg1');
    respond();
    await new Promise((resolve) => setTimeout(resolve));

    expect(navigateByUrl).toHaveBeenCalled();
    expect(service.submitting()).toBe(true);
    await expect(service.signUp('frank@x.com', 'Abcdefg1')).resolves.toEqual({ kind: 'busy' });

    finishNavigation(true);
    await first;
    expect(service.submitting()).toBe(false);
  });

  it('returns the generic D6 text for the email field when the email is in use', async () => {
    signUp.mockReturnValue(throwError(() => problem(400, 'auth.sign_up_failed')));

    await expect(service.signUp('taken@x.com', 'Abcdefg1')).resolves.toEqual({
      kind: 'fields',
      email: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_sign_up_failed],
    });
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(setSession).not.toHaveBeenCalled();
    expect(service.submitting()).toBe(false);
  });

  it('returns server field errors', async () => {
    signUp.mockReturnValue(
      throwError(() =>
        problem(400, 'validation.failed', [{ field: 'password', code: 'auth.password_too_weak' }]),
      ),
    );

    await expect(service.signUp('frank@x.com', 'Abcdefg1')).resolves.toEqual({
      kind: 'fields',
      password: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
    });
    expect(setSession).not.toHaveBeenCalled();
  });

  it.each([
    [429, 'rate_limit.exceeded'],
    [500, 'server.unexpected'],
  ])('returns a form message for %s %s', async (status, code) => {
    signUp.mockReturnValue(throwError(() => problem(status, code)));

    await expect(service.signUp('frank@x.com', 'Abcdefg1')).resolves.toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[code as ApiProblemDetailsCode],
    });
    expect(setSession).not.toHaveBeenCalled();
    expect(service.submitting()).toBe(false);
  });
});

describe('browserTimeZone', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the IANA time zone from Intl', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'America/Chicago',
    } as Intl.ResolvedDateTimeFormatOptions);

    expect(browserTimeZone()).toBe('America/Chicago');
  });

  it('sends nothing when the browser cannot tell', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: '',
    } as Intl.ResolvedDateTimeFormatOptions);

    expect(browserTimeZone()).toBeUndefined();
  });
});
