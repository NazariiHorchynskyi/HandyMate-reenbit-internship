import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../../api/error-messages';
import { ApiProblemDetailsCode, SwaggerException } from '../../../../api/generated/api-client';
import { AuthService } from '../../../../auth/auth.service';
import { RESET_PASSWORD_ROUTES } from '../reset-password.routes';

@Component({ template: '<p>Home</p>' })
class HomeStub {}

const USER_ID = '0192f3a4-aaaa-bbbb-cccc-0123456789ab';
const TOKEN = 'a+b/c=SECRET';
/** The link as the email has it: the token is URL-encoded. */
const LINK = `?userId=${USER_ID}&token=${encodeURIComponent(TOKEN)}`;

const LINK_EXPIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Auth_reset_link_invalid];
const TOO_MANY = ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded];
const SERVER_ERROR = ERROR_MESSAGES[ApiProblemDetailsCode.Server_unexpected];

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

describe('ResetPasswordPage', () => {
  let harness: RouterTestingHarness;
  let requestPasswordReset: Mock<AuthService['requestPasswordReset']>;
  let checkResetLink: Mock<AuthService['checkResetLink']>;
  let resetPassword: Mock<AuthService['resetPassword']>;
  let call: ReturnType<typeof deferred<void>>;
  let check: ReturnType<typeof deferred<boolean>>;
  let consoleLogs: ReturnType<typeof vi.spyOn>[];

  beforeEach(() => {
    requestPasswordReset = vi.fn<AuthService['requestPasswordReset']>(() => {
      call = deferred<void>();
      return call.promise;
    });
    checkResetLink = vi.fn<AuthService['checkResetLink']>(() => {
      check = deferred<boolean>();
      return check.promise;
    });
    resetPassword = vi.fn<AuthService['resetPassword']>(() => {
      call = deferred<void>();
      return call.promise;
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'reset-password',
            loadChildren: () => RESET_PASSWORD_ROUTES,
          },
          { path: '', component: HomeStub },
        ]),
        // A stub: the page's own calls are checked here; AuthService has its own tests.
        { provide: AuthService, useValue: { requestPasswordReset, checkResetLink, resetPassword } },
      ],
    });
    consoleLogs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
  });

  afterEach(() => vi.restoreAllMocks());

  async function open(query = '') {
    harness = await RouterTestingHarness.create(`/reset-password${query}`);
    await stable();
  }

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function text(selector: string): string | undefined {
    return query(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function email(): HTMLInputElement {
    return query<HTMLInputElement>('#reset-email')!;
  }

  function password(): HTMLInputElement {
    return query<HTMLInputElement>('#reset-password')!;
  }

  function confirmPassword(): HTMLInputElement {
    return query<HTMLInputElement>('#reset-confirm-password')!;
  }

  function primary(): HTMLElement {
    return query<HTMLElement>('.primary')!;
  }

  function banner(): HTMLElement | null {
    return query<HTMLElement>('app-banner');
  }

  function emailError(): string | undefined {
    return text('#reset-email-error');
  }

  function passwordErrors(): string[] {
    return [...root().querySelectorAll('#reset-password-error li')].map(
      (item) => item.textContent?.trim() ?? '',
    );
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function type(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await stable();
  }

  /** Types the new password and the same confirmation. */
  async function typeNewPassword(value: string) {
    await type(password(), value);
    await type(confirmPassword(), value);
  }

  async function submit() {
    primary().click();
    await stable();
  }

  async function sendEmail(value = 'frank@x.com') {
    await type(email(), value);
    await submit();
  }

  /** The link check answers. */
  async function linkChecked(valid: boolean) {
    check.resolve(valid);
    await stable();
  }

  async function checkFails(error: unknown) {
    check.reject(error);
    await stable();
  }

  async function answered() {
    call.resolve();
    await stable();
  }

  async function fails(error: unknown) {
    call.reject(error);
    await stable();
  }

  /** Opens the link and lets the check say the link works. */
  async function openValidLink() {
    await open(LINK);
    await linkChecked(true);
  }

  it('titles the page', async () => {
    await open();

    expect(TestBed.inject(Title).getTitle()).toBe('Reset password');
  });

  describe('request: asking for the email', () => {
    beforeEach(() => open());

    it('shows the layout: heading, lead, email field, button and the ways back', () => {
      expect(text('h1')).toBe('Forgot your password?');
      expect(text('.lead')).toBe(
        "Enter the email you signed up with. We'll send you a link to set a new password.",
      );
      expect(text('label[for="reset-email"]')).toBe('Email');
      expect(email().placeholder).toBe('name@example.com');
      expect(email().type).toBe('email');
      expect(email().getAttribute('autocomplete')).toBe('email');
      expect(primary().textContent?.trim()).toBe('Send reset link');
      // The arrow (phone, tablet) and the link (desktop), both named "Back to sign in".
      const links = [...root().querySelectorAll('a')].filter(
        (a) => (a.textContent?.trim() || a.getAttribute('aria-label')) === 'Back to sign in',
      );
      expect(links.map((a) => a.getAttribute('href'))).toEqual(['/sign-in', '/sign-in']);
      expect(query('a.back')?.getAttribute('aria-label')).toBe('Back to sign in');
      expect(query('a.back app-icon')).not.toBeNull();
      expect(emailError()).toBeUndefined();
      expect(requestPasswordReset).not.toHaveBeenCalled();
      expect(checkResetLink).not.toHaveBeenCalled();
    });

    it('shows no error before the first submit', async () => {
      await type(email(), 'frank@');
      email().dispatchEvent(new Event('blur'));
      await stable();

      expect(emailError()).toBeUndefined();
      expect(email().getAttribute('aria-invalid')).toBeNull();
    });

    it.each([
      ['empty', ''],
      ['not an email', 'a@'],
      ['too long', `${'a'.repeat(251)}@x.com`],
    ])('sends nothing for an email that is %s and puts focus on it', async (_, value) => {
      await sendEmail(value);

      expect(requestPasswordReset).not.toHaveBeenCalled();
      expect(emailError()).toBe('Enter an email like name@example.com.');
      expect(email().getAttribute('aria-invalid')).toBe('true');
      expect(email().getAttribute('aria-describedby')).toBe('reset-email-error');
      expect(document.activeElement).toBe(email());
    });

    it('then follows the input: the error goes as soon as the email is fixed', async () => {
      await sendEmail('a@');

      await type(email(), 'a@x.com');

      expect(emailError()).toBeUndefined();
      expect(email().getAttribute('aria-invalid')).toBeNull();
    });

    it('sends the trimmed email once and shows "Check your email"', async () => {
      await sendEmail(' a@x.com ');

      expect(requestPasswordReset).toHaveBeenCalledExactlyOnceWith('a@x.com');
      await answered();

      expect(text('h1')).toBe('Check your email');
      expect(text('app-banner')).toBe("We've sent a link to reset your password.");
      expect(text('p.text')).toBe(
        "The link works for 60 minutes and can be used once. If you don't see it, check your spam folder.",
      );
      expect(primary().textContent?.trim()).toBe('Back to sign in');
      expect(primary().getAttribute('href')).toBe('/sign-in');
      // The email is not repeated, and focus moved to the new heading.
      expect(root().textContent).not.toContain('a@x.com');
      expect(document.activeElement).toBe(query('h1'));
    });

    it('sends the form on Enter (the form is submitted without the button)', async () => {
      await type(email(), 'frank@x.com');

      query<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await stable();

      expect(requestPasswordReset).toHaveBeenCalledExactlyOnceWith('frank@x.com');
    });

    it('is busy while sending: a spinner, a disabled button, a read-only field, one request', async () => {
      await sendEmail();

      expect(primary().hasAttribute('disabled')).toBe(true);
      expect(primary().getAttribute('aria-busy')).toBe('true');
      expect(primary().querySelector('app-spinner')).not.toBeNull();
      expect(text('[role="status"]')).toBe('Sending the link…');
      expect(email().readOnly).toBe(true);

      primary().click();
      await stable();
      expect(requestPasswordReset).toHaveBeenCalledTimes(1);

      await answered();
      expect(query('form')).toBeNull();
    });

    it.each([
      ['429', problem(429, 'rate_limit.exceeded'), TOO_MANY],
      ['500', problem(500, 'server.unexpected'), SERVER_ERROR],
      ['status 0', new SwaggerException('Unknown Error', 0, '', {}, null), NETWORK_ERROR_MESSAGE],
    ])(
      'shows a danger banner for %s, takes focus and keeps the email',
      async (_, error, message) => {
        await sendEmail();

        await fails(error);

        expect(text('h1')).toBe('Forgot your password?');
        expect(banner()?.textContent?.trim()).toBe(message);
        expect(banner()?.classList).toContain('banner-danger');
        expect(banner()?.getAttribute('role')).toBe('alert');
        expect(document.activeElement).toBe(banner());
        expect(email().value).toBe('frank@x.com');
        expect(primary().hasAttribute('disabled')).toBe(false);
      },
    );

    it('says the email has no account, with a "Create an account" link, and keeps the email (1.4-T5)', async () => {
      await sendEmail();

      await fails(problem(400, 'auth.account_not_found'));

      expect(text('h1')).toBe('Forgot your password?');
      expect(banner()?.classList).toContain('banner-danger');
      expect(banner()?.getAttribute('role')).toBe('alert');
      expect(banner()?.querySelector('.text')?.textContent?.trim()).toBe(
        "We couldn't find an account with that email.",
      );
      // The banner's own action, under the sentence, not a link inside it.
      const action = banner()?.querySelector<HTMLAnchorElement>('a.action');
      expect(action?.textContent?.trim()).toBe('Create an account');
      expect(action?.getAttribute('href')).toBe('/sign-up');
      expect(banner()?.querySelector('.text a')).toBeNull();
      expect(document.activeElement).toBe(banner());
      expect(email().value).toBe('frank@x.com');
      expect(primary().hasAttribute('disabled')).toBe(false);
    });

    it('drops the "Create an account" link when the next failure is something else', async () => {
      await sendEmail();
      await fails(problem(400, 'auth.account_not_found'));

      await submit();
      await fails(problem(429, 'rate_limit.exceeded'));

      expect(banner()?.textContent?.trim()).toBe(TOO_MANY);
      expect(banner()?.querySelector('.action')).toBeNull();
    });

    it('removes the banner on the next submit and sends again', async () => {
      await sendEmail();
      await fails(problem(429, 'rate_limit.exceeded'));

      await submit();

      expect(banner()).toBeNull();
      expect(requestPasswordReset).toHaveBeenCalledTimes(2);
    });

    it('"Use a different email" goes back to an empty form', async () => {
      await sendEmail('a@x.com');
      await answered();

      query<HTMLButtonElement>('button.link')!.click();
      await stable();

      expect(text('h1')).toBe('Forgot your password?');
      expect(email().value).toBe('');
      expect(emailError()).toBeUndefined();
      expect(document.activeElement).toBe(query('h1'));
    });
  });

  describe('link mode: the link from the email', () => {
    it('checks the decoded link, then asks for the new password', async () => {
      await open(LINK);

      expect(checkResetLink).toHaveBeenCalledExactlyOnceWith(USER_ID, TOKEN);
      expect(text('h1')).toBe('Reset your password');
      expect(text('[role="status"]')).toBe('Checking your link…');
      expect(query('[role="status"] app-spinner')).not.toBeNull();

      await linkChecked(true);

      expect(text('h1')).toBe('Set a new password');
      expect(text('.lead')).toBe(
        'Choose a new password for your account. You will be signed in right after.',
      );
      expect(text('label[for="reset-password"]')).toBe('New password');
      expect(text('.hint')).toBe('At least 8 characters, with a capital letter and a digit.');
      expect(primary().textContent?.trim()).toBe('Save password');
      expect(password().getAttribute('autocomplete')).toBe('new-password');
      expect(password().type).toBe('password');
      expect(password().getAttribute('aria-describedby')).toBe('reset-password-hint');
      expect(text('label[for="reset-confirm-password"]')).toBe('Confirm password');
      expect(confirmPassword().getAttribute('autocomplete')).toBe('new-password');
      expect(confirmPassword().type).toBe('password');
      expect(confirmPassword().getAttribute('aria-describedby')).toBeNull();
      expect(root().querySelectorAll('.hint').length).toBe(1);
    });

    it('removes the query after the first render, in place, on the same page instance', async () => {
      await open(LINK);
      const page = root();

      await stable();

      expect(url()).toBe('/reset-password');
      expect(harness.routeNativeElement).toBe(page);
      await linkChecked(true);
      expect(harness.routeNativeElement).toBe(page);
      expect(text('h1')).toBe('Set a new password');
      // Nothing of the router or the history holds the token.
      expect(JSON.stringify(TestBed.inject(Location).getState() ?? null)).not.toContain('SECRET');
      expect(JSON.stringify(history.state ?? null)).not.toContain('SECRET');
      expect(root().innerHTML).not.toContain('SECRET');
      expect(root().innerHTML).not.toContain(encodeURIComponent(TOKEN));
    });

    it('cleans the address with router.navigate([], { replaceUrl: true }), so the token is not left in the history', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

      await open(LINK);

      expect(navigate).toHaveBeenCalledExactlyOnceWith([], { replaceUrl: true });
    });

    it.each([
      ['the link works', () => linkChecked(true), 'Set a new password'],
      ['the link is dead', () => linkChecked(false), 'This link has expired'],
      [
        'the check could not be made',
        () => checkFails(problem(500, 'server.unexpected')),
        "We couldn't check your link",
      ],
    ])('moves focus to the new heading when %s', async (_, answer, heading) => {
      await open(LINK);

      await answer();

      expect(text('h1')).toBe(heading);
      expect(document.activeElement).toBe(query('h1'));
    });

    it('ignores the answer of the check when the page has been left meanwhile', async () => {
      await open(LINK);
      const page = root();

      await harness.navigateByUrl('/');
      await linkChecked(true);

      expect(text('p')).toBe('Home');
      expect(page.isConnected).toBe(false);
      expect(page.textContent).not.toContain('Set a new password');
      for (const log of consoleLogs) {
        expect(log).not.toHaveBeenCalled();
      }
    });

    it('opens a link with the query in any order', async () => {
      await open(`?token=${encodeURIComponent(TOKEN)}&userId=${USER_ID}`);

      expect(checkResetLink).toHaveBeenCalledExactlyOnceWith(USER_ID, TOKEN);
    });

    it('shows "This link has expired." when the check says the link is dead', async () => {
      await open(LINK);

      await linkChecked(false);

      expect(text('h1')).toBe('This link has expired');
      expect(banner()?.textContent?.trim()).toBe(LINK_EXPIRED);
      expect(banner()?.classList).toContain('banner-danger');
      expect(primary().textContent?.trim()).toBe('Request a new link');
      expect(query('a.back-link')?.getAttribute('href')).toBe('/sign-in');
      expect(password()).toBeNull();
    });

    it('"Request a new link" shows an empty request form and forgets the link', async () => {
      await open(LINK);
      await linkChecked(false);

      primary().click();
      await stable();

      expect(text('h1')).toBe('Forgot your password?');
      expect(email().value).toBe('');
      expect(document.activeElement).toBe(query('h1'));
    });

    it.each([
      ['only userId', `?userId=${USER_ID}`],
      ['only token', `?token=${encodeURIComponent(TOKEN)}`],
      ['an empty userId', `?userId=&token=${encodeURIComponent(TOKEN)}`],
      ['an empty token', `?userId=${USER_ID}&token=`],
      ['a blank userId', `?userId=%20%20&token=${encodeURIComponent(TOKEN)}`],
      ['a blank token', `?userId=${USER_ID}&token=%20%20`],
    ])('is the "expired" screen with no request for a link with %s', async (_, link) => {
      await open(link);

      expect(checkResetLink).not.toHaveBeenCalled();
      expect(text('h1')).toBe('This link has expired');
      expect(banner()?.textContent?.trim()).toBe(LINK_EXPIRED);
      expect(url()).toBe('/reset-password');
    });

    it('stays in request mode when other parameters come alone', async () => {
      await open('?utm_source=mail&foo=1');

      expect(checkResetLink).not.toHaveBeenCalled();
      expect(text('h1')).toBe('Forgot your password?');
    });

    it.each([
      ['429', problem(429, 'rate_limit.exceeded'), TOO_MANY],
      ['500', problem(500, 'server.unexpected'), SERVER_ERROR],
      ['status 0', new SwaggerException('Unknown Error', 0, '', {}, null), NETWORK_ERROR_MESSAGE],
    ])(
      'says it could not check the link for %s and offers Try again',
      async (_, error, message) => {
        await open(LINK);

        await checkFails(error);

        expect(text('h1')).toBe("We couldn't check your link");
        expect(banner()?.textContent?.trim()).toBe(message);
        expect(banner()?.classList).toContain('banner-danger');
        expect(banner()?.getAttribute('role')).toBe('alert');
        expect(primary().textContent?.trim()).toBe('Try again');
      },
    );

    it('checks the same link again on Try again', async () => {
      await open(LINK);
      await checkFails(problem(500, 'server.unexpected'));

      primary().click();
      await stable();

      expect(text('h1')).toBe('Reset your password');
      expect(checkResetLink).toHaveBeenCalledTimes(2);
      expect(checkResetLink).toHaveBeenLastCalledWith(USER_ID, TOKEN);

      await linkChecked(true);
      expect(text('h1')).toBe('Set a new password');
    });

    it('leaves no query in the address, so a new visit to the address shows the request form', async () => {
      await open(LINK);
      await linkChecked(true);

      // A reload or Back opens the address the page left behind: a new page, with no link in it.
      expect(url()).toBe('/reset-password');
      await harness.navigateByUrl('/');
      await harness.navigateByUrl('/reset-password');

      expect(text('h1')).toBe('Forgot your password?');
      expect(checkResetLink).toHaveBeenCalledTimes(1);
    });
  });

  describe('newPassword: saving the new password', () => {
    beforeEach(() => openValidLink());

    it('shows no error before the first submit', async () => {
      await type(password(), 'abc');

      expect(passwordErrors()).toEqual([]);
      expect(password().getAttribute('aria-invalid')).toBeNull();
    });

    it('sends nothing for a weak password: one text per unmet rule, focus on the field', async () => {
      await type(password(), 'abc');
      await submit();

      expect(resetPassword).not.toHaveBeenCalled();
      expect(passwordErrors()).toEqual([
        'Use at least 8 characters.',
        'Add a capital letter (A–Z).',
        'Add a digit (0–9).',
      ]);
      expect(password().getAttribute('aria-invalid')).toBe('true');
      expect(password().getAttribute('aria-describedby')).toBe(
        'reset-password-hint reset-password-error',
      );
      expect(document.activeElement).toBe(password());
    });

    it('sends nothing for an empty password', async () => {
      await submit();

      expect(resetPassword).not.toHaveBeenCalled();
      expect(passwordErrors().length).toBe(3);
      expect(document.activeElement).toBe(password());
    });

    it('hides each error as soon as its rule is met', async () => {
      await type(password(), 'abc');
      await submit();

      await type(password(), 'abcdefgh');
      expect(passwordErrors()).toEqual(['Add a capital letter (A–Z).', 'Add a digit (0–9).']);

      await type(password(), 'Abcdefg1');
      expect(passwordErrors()).toEqual([]);
      expect(password().getAttribute('aria-invalid')).toBeNull();
    });

    it('shows and hides the password', async () => {
      await type(password(), 'Secret123');
      const toggle = query<HTMLButtonElement>('button[aria-controls="reset-password"]')!;

      toggle.click();
      await stable();
      expect(password().type).toBe('text');
      expect(toggle.textContent?.replace(/\s+/g, ' ').trim()).toBe('Hide password');

      toggle.click();
      await stable();
      expect(password().type).toBe('password');
      expect(password().value).toBe('Secret123');
    });

    it(`sends nothing and shows "Passwords don't match." when the confirmation differs`, async () => {
      await type(password(), 'NewPassword1');
      await type(confirmPassword(), 'NewPassword2');
      await submit();

      expect(resetPassword).not.toHaveBeenCalled();
      expect(text('#reset-confirm-password-error')).toBe("Passwords don't match.");
      expect(passwordErrors()).toEqual([]);
      expect(confirmPassword().getAttribute('aria-invalid')).toBe('true');
      expect(confirmPassword().getAttribute('aria-describedby')).toBe(
        'reset-confirm-password-error',
      );
      expect(document.activeElement).toBe(confirmPassword());
    });

    it('shows no mismatch before the first submit, then follows both fields', async () => {
      await type(password(), 'NewPassword1');
      await type(confirmPassword(), 'New');
      expect(text('#reset-confirm-password-error')).toBeUndefined();

      await submit();
      expect(text('#reset-confirm-password-error')).toBe("Passwords don't match.");

      await type(confirmPassword(), 'NewPassword1');
      expect(text('#reset-confirm-password-error')).toBeUndefined();

      await type(password(), 'NewPassword12');
      expect(text('#reset-confirm-password-error')).toBe("Passwords don't match.");
    });

    it('shows and hides each password on its own', async () => {
      await typeNewPassword('Secret123');
      const confirmToggle = query<HTMLButtonElement>(
        'button[aria-controls="reset-confirm-password"]',
      )!;

      confirmToggle.click();
      await stable();
      expect(confirmPassword().type).toBe('text');
      expect(password().type).toBe('password');

      confirmToggle.click();
      await stable();
      expect(confirmPassword().type).toBe('password');
      expect(confirmPassword().value).toBe('Secret123');
    });

    it('saves with the values of the link, signs in and goes to / in place of the reset page', async () => {
      await typeNewPassword('NewPassword1');
      await submit();

      expect(resetPassword).toHaveBeenCalledExactlyOnceWith(USER_ID, TOKEN, 'NewPassword1');
      // Busy: nothing changes until the home page is shown.
      expect(primary().hasAttribute('disabled')).toBe(true);
      expect(primary().getAttribute('aria-busy')).toBe('true');
      expect(text('[role="status"]')).toBe('Saving your password…');
      expect(password().readOnly).toBe(true);

      await answered();

      expect(url()).toBe('/');
      expect(text('p')).toBe('Home');
      expect(JSON.stringify(TestBed.inject(Location).getState() ?? null)).not.toContain('SECRET');
    });

    it('ignores the answer of the save when the page has been left meanwhile', async () => {
      await typeNewPassword('NewPassword1');
      await submit();
      const page = root();

      await harness.navigateByUrl('/');
      await answered();

      expect(text('p')).toBe('Home');
      expect(page.isConnected).toBe(false);
      expect(page.textContent).not.toContain('This link has expired');
      for (const log of consoleLogs) {
        expect(log).not.toHaveBeenCalled();
      }
    });

    it('forgets the used link and the password when the page stays after a successful save', async () => {
      // The router refuses to leave: the page stays although the password is changed.
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(false);
      await typeNewPassword('NewPassword1');
      await submit();

      await answered();

      expect(text('h1')).toBe('Set a new password');
      expect(password().value).toBe('');
      expect(confirmPassword().value).toBe('');
      expect(password().readOnly).toBe(false);

      // A second "Save password" asks for a password first: it neither sends the used token again nor shows "expired".
      await submit();
      expect(resetPassword).toHaveBeenCalledTimes(1);
      expect(text('h1')).toBe('Set a new password');
      expect(passwordErrors().length).toBeGreaterThan(0);
    });

    it('sends only one request on a double tap', async () => {
      await typeNewPassword('NewPassword1');
      await submit();

      primary().click();
      await stable();

      expect(resetPassword).toHaveBeenCalledTimes(1);
    });

    it("puts the server's weak-password text under the field, until the next keystroke", async () => {
      await typeNewPassword('Abcdefg1');
      await submit();

      await fails(
        problem(400, 'validation.failed', [
          { field: 'newPassword', code: 'auth.password_too_weak' },
        ]),
      );

      expect(passwordErrors()).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak],
      ]);
      expect(banner()).toBeNull();
      expect(document.activeElement).toBe(password());
      expect(password().value).toBe('Abcdefg1');

      await type(password(), 'Abcdefg12');
      expect(passwordErrors()).toEqual([]);
    });

    it('shows a danger banner for a 400 with no known field', async () => {
      await typeNewPassword('Abcdefg1');
      await submit();

      await fails(problem(400, 'validation.failed'));

      expect(banner()?.textContent?.trim()).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
      );
      expect(passwordErrors()).toEqual([]);
      expect(password().value).toBe('Abcdefg1');
    });

    it('moves to "This link has expired." when the link died meanwhile, dropping the password', async () => {
      await typeNewPassword('Abcdefg1');
      await submit();

      await fails(problem(400, 'auth.reset_link_invalid'));

      expect(text('h1')).toBe('This link has expired');
      expect(banner()?.textContent?.trim()).toBe(LINK_EXPIRED);
      expect(password()).toBeNull();
      expect(url()).toBe('/reset-password');
    });

    it.each([
      ['429', problem(429, 'rate_limit.exceeded'), TOO_MANY],
      ['500', problem(500, 'server.unexpected'), SERVER_ERROR],
      ['status 0', new SwaggerException('Unknown Error', 0, '', {}, null), NETWORK_ERROR_MESSAGE],
    ])(
      'shows a danger banner for %s, takes focus and keeps the password',
      async (_, error, message) => {
        await typeNewPassword('Abcdefg1');
        await submit();

        await fails(error);

        expect(text('h1')).toBe('Set a new password');
        expect(banner()?.textContent?.trim()).toBe(message);
        expect(banner()?.getAttribute('role')).toBe('alert');
        expect(document.activeElement).toBe(banner());
        expect(password().value).toBe('Abcdefg1');
        expect(primary().hasAttribute('disabled')).toBe(false);
        expect(url()).toBe('/reset-password');
      },
    );

    it('can save again after a failure with the same link', async () => {
      await typeNewPassword('Abcdefg1');
      await submit();
      await fails(problem(500, 'server.unexpected'));

      await submit();

      expect(banner()).toBeNull();
      expect(resetPassword).toHaveBeenCalledTimes(2);
      expect(resetPassword).toHaveBeenLastCalledWith(USER_ID, TOKEN, 'Abcdefg1');
    });
  });

  it('never writes the token to the console', async () => {
    await openValidLink();
    await typeNewPassword('Abcdefg1');
    await submit();
    await fails(problem(500, 'server.unexpected'));

    for (const spy of consoleLogs) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain('SECRET');
      expect(JSON.stringify(spy.mock.calls)).not.toContain(encodeURIComponent(TOKEN));
    }
  });
});
