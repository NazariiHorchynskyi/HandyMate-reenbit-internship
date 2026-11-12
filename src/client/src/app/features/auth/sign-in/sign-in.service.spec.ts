import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, Subject, throwError } from 'rxjs';
import type { Mock, MockInstance } from 'vitest';
import {
  ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
} from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  AuthClient,
  AuthSessionResponse,
  SignInRequest,
  SwaggerException,
} from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';
import { AFTER_SIGN_IN_PATH, SignInService } from './sign-in.service';

const RESPONSE: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: '2026-11-10T13:00:00Z',
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: '2026-11-17T12:00:00Z',
};

function problem(status: number, code: string) {
  return { type: 't', title: 'x', status, code };
}

describe('SignInService', () => {
  let signIn: Mock<(request: SignInRequest) => Observable<AuthSessionResponse>>;
  let response: Subject<AuthSessionResponse>;
  let setSession: Mock<AuthService['setSession']>;
  let navigateByUrl: MockInstance<Router['navigateByUrl']>;
  let service: SignInService;

  beforeEach(() => {
    response = new Subject<AuthSessionResponse>();
    signIn = vi.fn<(request: SignInRequest) => Observable<AuthSessionResponse>>(() => response);
    setSession = vi.fn<AuthService['setSession']>();

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthClient, useValue: { signIn } },
        // A stub: these tests check what sign-in hands over; AuthService has its own tests.
        { provide: AuthService, useValue: { setSession } },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service = TestBed.inject(SignInService);
  });

  function respond(value: AuthSessionResponse = RESPONSE) {
    response.next(value);
    response.complete();
  }

  it('sends one request with the email and the password', async () => {
    const result = service.signIn('frank@x.com', 'secret');
    respond();
    await result;

    expect(signIn).toHaveBeenCalledExactlyOnceWith({ email: 'frank@x.com', password: 'secret' });
  });

  it('stores the session through AuthService, then goes to / in place of sign-in', async () => {
    const result = service.signIn('frank@x.com', 'secret');
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(AFTER_SIGN_IN_PATH).toBe('/');
    expect(setSession).toHaveBeenCalledExactlyOnceWith(RESPONSE);
    expect(navigateByUrl).toHaveBeenCalledWith(AFTER_SIGN_IN_PATH, { replaceUrl: true });
    // The guard on / reads the session, so it must be stored before the navigation starts.
    expect(setSession.mock.invocationCallOrder[0]).toBeLessThan(
      navigateByUrl.mock.invocationCallOrder[0],
    );
  });

  it('returns to the safe address the expired session was on, in place of sign-in', async () => {
    const result = service.signIn('frank@x.com', 'secret', '/more?x=1');
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/more?x=1', { replaceUrl: true });
    expect(setSession.mock.invocationCallOrder[0]).toBeLessThan(
      navigateByUrl.mock.invocationCallOrder[0],
    );
  });

  it.each([
    ['//evil.com'],
    ['https://evil.com'],
    ['/\\evil.com'],
    ['javascript:alert(1)'],
    ['/sign-in'],
    ['/sign-up'],
    [''],
    [null],
    [undefined],
    [`/${'a'.repeat(2000)}`],
    ['/(popup:x)'],
    ['/more/(x:sign-in)'],
    ['/more\u007f'],
    ['/\u0085/evil.com'],
    ['/more\u009f'],
  ])('falls back to / for the unsafe return address %j', async (returnUrl) => {
    const result = service.signIn('frank@x.com', 'secret', returnUrl);
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(AFTER_SIGN_IN_PATH, {
      replaceUrl: true,
    });
  });

  it('goes to / when the navigation to the safe return address does not happen', async () => {
    navigateByUrl.mockResolvedValueOnce(false);

    const result = service.signIn('frank@x.com', 'secret', '/more?x=1');
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(navigateByUrl).toHaveBeenCalledTimes(2);
    expect(navigateByUrl).toHaveBeenNthCalledWith(1, '/more?x=1', { replaceUrl: true });
    expect(navigateByUrl).toHaveBeenNthCalledWith(2, AFTER_SIGN_IN_PATH, { replaceUrl: true });
    expect(service.submitting()).toBe(false);
  });

  it('goes to / when the navigation to the safe return address throws', async () => {
    navigateByUrl.mockRejectedValueOnce(new Error('Cannot match any routes'));

    const result = service.signIn('frank@x.com', 'secret', '/more?x=1');
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(navigateByUrl).toHaveBeenNthCalledWith(2, AFTER_SIGN_IN_PATH, { replaceUrl: true });
  });

  it('does not use the return address when the sign-in fails', async () => {
    signIn.mockReturnValue(throwError(() => problem(401, 'auth.invalid_credentials')));

    await service.signIn('frank@x.com', 'secret', '/more');

    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('is busy while the request is on its way and sends only one at a time', async () => {
    const first = service.signIn('frank@x.com', 'secret');

    expect(service.submitting()).toBe(true);
    await expect(service.signIn('frank@x.com', 'secret')).resolves.toEqual({ kind: 'busy' });
    expect(signIn).toHaveBeenCalledTimes(1);

    respond();
    await first;
    expect(service.submitting()).toBe(false);
  });

  it('stays busy until the page after sign-in is shown', async () => {
    let finishNavigation!: (value: boolean) => void;
    navigateByUrl.mockReturnValue(
      new Promise<boolean>((resolve) => {
        finishNavigation = resolve;
      }),
    );

    const first = service.signIn('frank@x.com', 'secret');
    respond();
    await new Promise((resolve) => setTimeout(resolve));

    expect(navigateByUrl).toHaveBeenCalled();
    expect(service.submitting()).toBe(true);
    await expect(service.signIn('frank@x.com', 'secret')).resolves.toEqual({ kind: 'busy' });

    finishNavigation(true);
    await first;
    expect(service.submitting()).toBe(false);
  });

  it.each([
    [
      '401 wrong password',
      problem(401, 'auth.invalid_credentials'),
      'Email or password is incorrect.',
    ],
    [
      '400 malformed body',
      problem(400, 'validation.failed'),
      ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
    ],
    [
      '429',
      problem(429, 'rate_limit.exceeded'),
      ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
    ],
    [
      '500',
      problem(500, 'server.unexpected'),
      ERROR_MESSAGES[ApiProblemDetailsCode.Server_unexpected],
    ],
    ['status 0', new SwaggerException('Unknown Error', 0, '', {}, null), NETWORK_ERROR_MESSAGE],
    [
      'an answer without a body',
      new SwaggerException('Bad Gateway', 502, '', {}, null),
      FALLBACK_ERROR_MESSAGE,
    ],
  ])('returns one form message for %s and stores no session', async (_, error, message) => {
    signIn.mockReturnValue(throwError(() => error));

    await expect(service.signIn('frank@x.com', 'secret')).resolves.toEqual({
      kind: 'failed',
      message,
    });
    expect(setSession).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(service.submitting()).toBe(false);
  });

  it('says that the email has no account, so the page can offer to create one (1.4-T5)', async () => {
    signIn.mockReturnValue(throwError(() => problem(400, 'auth.account_not_found')));

    await expect(service.signIn('frank@x.com', 'secret', '/more')).resolves.toEqual({
      kind: 'failed',
      message: 'No account found with this email.',
      accountNotFound: true,
    });
    expect(setSession).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(service.submitting()).toBe(false);
  });
});
