import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, Subject, throwError } from 'rxjs';
import type { Mock, MockInstance } from 'vitest';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import {
  AccessTokenResponse,
  ApiProblemDetailsCode,
  AuthClient,
  SignUpRequest,
} from '../../../api/generated/api-client';
import { AFTER_SIGN_UP_PATH, SIGN_UP_PATH, SignUpFlow, browserTimeZone } from './sign-up-flow';
import { SIGN_UP_SESSION, SignUpSession } from './sign-up-session';

const RESPONSE: AccessTokenResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: '2026-11-05T13:00:00Z',
};

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('SignUpFlow', () => {
  let signUp: Mock<(request: SignUpRequest) => Observable<AccessTokenResponse>>;
  let response: Subject<AccessTokenResponse>;
  let session: SignUpSession;
  let navigateByUrl: MockInstance<Router['navigateByUrl']>;
  let flow: SignUpFlow;

  beforeEach(() => {
    response = new Subject<AccessTokenResponse>();
    signUp = vi.fn<(request: SignUpRequest) => Observable<AccessTokenResponse>>(() => response);
    session = { setSession: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        SignUpFlow,
        { provide: AuthClient, useValue: { signUp } },
        { provide: SIGN_UP_SESSION, useValue: session },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    flow = TestBed.inject(SignUpFlow);
    flow.setEmail(' frank@x.com ');
  });

  function respond(value: AccessTokenResponse = RESPONSE) {
    response.next(value);
    response.complete();
  }

  it('keeps the email trimmed', () => {
    expect(flow.email()).toBe('frank@x.com');
    expect(flow.hasEmail()).toBe(true);
  });

  it('sends one request with the email, the password and the browser time zone', async () => {
    const result = flow.submit('Abcdefg1');
    respond();
    await result;

    expect(signUp).toHaveBeenCalledTimes(1);
    expect(signUp).toHaveBeenCalledWith({
      email: 'frank@x.com',
      password: 'Abcdefg1',
      timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it('passes the response to the session and goes to / on success', async () => {
    flow.passwordDraft = 'Abcdefg1';

    const result = flow.submit('Abcdefg1');
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(session.setSession).toHaveBeenCalledWith(RESPONSE);
    expect(navigateByUrl).toHaveBeenCalledWith(AFTER_SIGN_UP_PATH, { replaceUrl: true });
    expect(flow.passwordDraft).toBe('');
  });

  it('is busy while the request is on its way and sends only one at a time', async () => {
    const first = flow.submit('Abcdefg1');

    expect(flow.submitting()).toBe(true);
    await expect(flow.submit('Abcdefg1')).resolves.toEqual({ kind: 'busy' });
    expect(signUp).toHaveBeenCalledTimes(1);

    respond();
    await first;
    expect(flow.submitting()).toBe(false);
  });

  it('stays busy until the page after sign-up is shown', async () => {
    let finishNavigation: (value: boolean) => void = () => undefined;
    navigateByUrl.mockReturnValue(new Promise((resolve) => (finishNavigation = resolve)));

    const result = flow.submit('Abcdefg1');
    respond();
    await vi.waitFor(() => expect(navigateByUrl).toHaveBeenCalled());

    expect(flow.submitting()).toBe(true);
    await expect(flow.submit('Abcdefg1')).resolves.toEqual({ kind: 'busy' });

    finishNavigation(true);
    await result;
    expect(flow.submitting()).toBe(false);
    expect(signUp).toHaveBeenCalledTimes(1);
  });

  it('takes the user back to step 1 with the server error for the email', async () => {
    signUp.mockReturnValue(
      throwError(() =>
        problem(400, 'validation.failed', [{ field: 'email', code: 'auth.email_invalid' }]),
      ),
    );

    const result = await flow.submit('Abcdefg1');

    const message = ERROR_MESSAGES[ApiProblemDetailsCode.Auth_email_invalid];
    expect(result).toEqual({ kind: 'fields', email: message });
    expect(navigateByUrl).toHaveBeenCalledWith(SIGN_UP_PATH, { replaceUrl: true });
    expect(flow.takeEmailError()).toBe(message);
    expect(flow.takeEmailError()).toBeNull();
    expect(flow.email()).toBe('frank@x.com');
    expect(flow.submitting()).toBe(false);
    expect(session.setSession).not.toHaveBeenCalled();
  });

  it('returns a password error without leaving step 2', async () => {
    signUp.mockReturnValue(
      throwError(() =>
        problem(400, 'validation.failed', [{ field: 'password', code: 'auth.password_too_weak' }]),
      ),
    );

    await expect(flow.submit('Abcdefg1')).resolves.toEqual({
      kind: 'fields',
      password: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
    });
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'auth.sign_up_failed'],
    [429, 'rate_limit.exceeded'],
    [500, 'server.unexpected'],
  ])('returns a form message for %s %s and keeps the input', async (status, code) => {
    signUp.mockReturnValue(throwError(() => problem(status, code)));
    flow.passwordDraft = 'Abcdefg1';

    await expect(flow.submit('Abcdefg1')).resolves.toEqual({
      kind: 'form',
      message: ERROR_MESSAGES[code as ApiProblemDetailsCode],
    });
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(flow.email()).toBe('frank@x.com');
    expect(flow.passwordDraft).toBe('Abcdefg1');
    expect(flow.submitting()).toBe(false);
  });

  it('forgets everything on reset', () => {
    flow.passwordDraft = 'Abcdefg1';

    flow.reset();

    expect(flow.email()).toBe('');
    expect(flow.hasEmail()).toBe(false);
    expect(flow.passwordDraft).toBe('');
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
