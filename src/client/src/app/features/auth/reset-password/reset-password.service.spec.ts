import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Mock, MockInstance } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';
import { AFTER_RESET_PASSWORD_PATH, ResetPasswordService } from './reset-password.service';

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('ResetPasswordService', () => {
  let requestPasswordReset: Mock<AuthService['requestPasswordReset']>;
  let checkResetLink: Mock<AuthService['checkResetLink']>;
  let resetPassword: Mock<AuthService['resetPassword']>;
  let navigateByUrl: MockInstance<Router['navigateByUrl']>;
  let service: ResetPasswordService;

  beforeEach(() => {
    requestPasswordReset = vi.fn<AuthService['requestPasswordReset']>().mockResolvedValue();
    checkResetLink = vi.fn<AuthService['checkResetLink']>().mockResolvedValue(true);
    resetPassword = vi.fn<AuthService['resetPassword']>().mockResolvedValue();
    TestBed.configureTestingModule({
      providers: [
        // A stub: these tests check what the reset page hands over; AuthService has its own tests.
        { provide: AuthService, useValue: { requestPasswordReset, checkResetLink, resetPassword } },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service = TestBed.inject(ResetPasswordService);
  });

  describe('request', () => {
    it('asks for the link and says it was sent', async () => {
      await expect(service.request('frank@x.com')).resolves.toEqual({ kind: 'sent' });

      expect(requestPasswordReset).toHaveBeenCalledExactlyOnceWith('frank@x.com');
      expect(navigateByUrl).not.toHaveBeenCalled();
      expect(service.submitting()).toBe(false);
    });

    it.each([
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
    ])('returns the message for %s', async (_, error, message) => {
      requestPasswordReset.mockRejectedValue(error);

      await expect(service.request('frank@x.com')).resolves.toEqual({ kind: 'failed', message });
      expect(service.submitting()).toBe(false);
    });

    it('says that the email has no account, so the page can offer to create one (1.4-T5)', async () => {
      requestPasswordReset.mockRejectedValue(problem(400, 'auth.account_not_found'));

      await expect(service.request('frank@x.com')).resolves.toEqual({
        kind: 'failed',
        message: "We couldn't find an account with that email.",
        accountNotFound: true,
      });
      expect(service.submitting()).toBe(false);
    });

    it('is busy while the request is on its way and sends only one at a time', async () => {
      const call = deferred<void>();
      requestPasswordReset.mockReturnValue(call.promise);

      const first = service.request('frank@x.com');
      expect(service.submitting()).toBe(true);
      await expect(service.request('frank@x.com')).resolves.toEqual({ kind: 'busy' });
      expect(requestPasswordReset).toHaveBeenCalledTimes(1);

      call.resolve();
      await first;
      expect(service.submitting()).toBe(false);
    });
  });

  describe('check', () => {
    it('says the link is valid', async () => {
      await expect(service.check('user-1', 'tok')).resolves.toEqual({ kind: 'valid' });

      expect(checkResetLink).toHaveBeenCalledExactlyOnceWith('user-1', 'tok');
      expect(service.submitting()).toBe(false);
    });

    it('says the link is invalid when the server refuses it', async () => {
      checkResetLink.mockResolvedValue(false);

      await expect(service.check('user-1', 'tok')).resolves.toEqual({ kind: 'invalid' });
    });

    it.each([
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
    ])('says the check failed, not that the link is invalid, for %s', async (_, error, message) => {
      checkResetLink.mockRejectedValue(error);

      await expect(service.check('user-1', 'tok')).resolves.toEqual({ kind: 'failed', message });
      expect(service.submitting()).toBe(false);
    });

    it('sends only one request at a time', async () => {
      const call = deferred<boolean>();
      checkResetLink.mockReturnValue(call.promise);

      const first = service.check('user-1', 'tok');
      await expect(service.check('user-1', 'tok')).resolves.toEqual({ kind: 'busy' });
      expect(checkResetLink).toHaveBeenCalledTimes(1);

      call.resolve(true);
      await first;
    });
  });

  describe('reset', () => {
    it('sets the password, then goes to / in place of the reset page', async () => {
      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'success',
      });

      expect(resetPassword).toHaveBeenCalledExactlyOnceWith('user-1', 'tok', 'NewPassword1');
      expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(AFTER_RESET_PASSWORD_PATH, {
        replaceUrl: true,
      });
      // The guard on / reads the session, so it must be stored (resetPassword resolved) before the navigation.
      expect(resetPassword.mock.invocationCallOrder[0]).toBeLessThan(
        navigateByUrl.mock.invocationCallOrder[0],
      );
      expect(service.submitting()).toBe(false);
    });

    it('stays busy until the page after the reset is shown, and sends only one at a time', async () => {
      const navigation = deferred<boolean>();
      navigateByUrl.mockReturnValue(navigation.promise);

      const first = service.reset('user-1', 'tok', 'NewPassword1');
      await new Promise((resolve) => setTimeout(resolve));

      expect(navigateByUrl).toHaveBeenCalled();
      expect(service.submitting()).toBe(true);
      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'busy',
      });
      expect(resetPassword).toHaveBeenCalledTimes(1);

      navigation.resolve(true);
      await first;
      expect(service.submitting()).toBe(false);
    });

    it.each([
      ['refuses the navigation', () => navigateByUrl.mockResolvedValue(false)],
      ['throws in the navigation', () => navigateByUrl.mockRejectedValue(new Error('boom'))],
    ])('is not busy any more when the router %s', async (_, arrange) => {
      arrange();

      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'success',
      });
      expect(service.submitting()).toBe(false);
    });

    it.each([
      ['refuses the navigation', () => navigateByUrl.mockResolvedValueOnce(false)],
      ['throws in the navigation', () => navigateByUrl.mockRejectedValueOnce(new Error('boom'))],
    ])('goes to / once more when the router %s the first time', async (_, arrange) => {
      arrange();

      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'success',
      });

      expect(navigateByUrl).toHaveBeenCalledTimes(2);
      expect(navigateByUrl).toHaveBeenLastCalledWith(AFTER_RESET_PASSWORD_PATH, {
        replaceUrl: true,
      });
    });

    it('tries to go to / only twice, and then ends quietly', async () => {
      navigateByUrl.mockResolvedValue(false);

      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'success',
      });

      expect(navigateByUrl).toHaveBeenCalledTimes(2);
    });

    it('returns the weak-password text for the field and does not navigate', async () => {
      resetPassword.mockRejectedValue(
        problem(400, 'validation.failed', [
          { field: 'newPassword', code: 'auth.password_too_weak' },
        ]),
      );

      await expect(service.reset('user-1', 'tok', 'abc')).resolves.toEqual({
        kind: 'fields',
        newPassword: ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
      });
      expect(navigateByUrl).not.toHaveBeenCalled();
      expect(service.submitting()).toBe(false);
    });

    it('says the link is invalid for auth.reset_link_invalid', async () => {
      resetPassword.mockRejectedValue(problem(400, 'auth.reset_link_invalid'));

      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'invalid',
      });
      expect(navigateByUrl).not.toHaveBeenCalled();
    });

    it.each([
      [429, 'rate_limit.exceeded'],
      [500, 'server.unexpected'],
    ])('returns a form message for %s %s and does not navigate', async (status, code) => {
      resetPassword.mockRejectedValue(problem(status, code));

      await expect(service.reset('user-1', 'tok', 'NewPassword1')).resolves.toEqual({
        kind: 'form',
        message: ERROR_MESSAGES[code as ApiProblemDetailsCode],
      });
      expect(navigateByUrl).not.toHaveBeenCalled();
      expect(service.submitting()).toBe(false);
    });
  });
});
