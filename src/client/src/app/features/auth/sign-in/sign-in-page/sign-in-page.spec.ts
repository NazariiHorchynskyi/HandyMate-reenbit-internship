import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  AuthClient,
  AuthSessionResponse,
  SignInRequest,
  SwaggerException,
} from '../../../../api/generated/api-client';
import { routes } from '../../../../app.routes';
import { AuthService } from '../../../../auth/auth.service';
import { REFRESH_TOKEN_KEY } from '../../../../auth/token-storage';
import { PROVIDER_ROUTES, firstTabUrl } from '../../../../layout/provider-shell/provider-routes';

// Valid from now on: an expired access token would make the guard on / try a real refresh.
const RESPONSE: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
};

const WRONG_CREDENTIALS = 'Email or password is incorrect.';
const ACCOUNT_NOT_FOUND = "We couldn't find an account with that email.";

function problem(status: number, code: string) {
  return { type: 't', title: 'x', status, code };
}

describe('SignInPage', () => {
  let harness: RouterTestingHarness;
  let signIn: Mock<(request: SignInRequest) => Observable<AuthSessionResponse>>;
  let response: Subject<AuthSessionResponse>;

  beforeEach(async () => {
    // Without isolation another spec file may have left a refresh token: `guestGuard` would redirect `/sign-in` to `/`.
    localStorage.clear();
    signIn = vi.fn<(request: SignInRequest) => Observable<AuthSessionResponse>>(() => {
      response = new Subject<AuthSessionResponse>();
      return response;
    });
    TestBed.configureTestingModule({
      // The app's own routes, so the lazy /sign-in route and its guard are covered too.
      providers: [provideRouter(routes), { provide: AuthClient, useValue: { signIn } }],
    });
    harness = await RouterTestingHarness.create('/sign-in');
  });

  // Sign-in stores the refresh token through the real AuthService and TokenStorage.
  afterEach(() => localStorage.clear());

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function email(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-in-email')!;
  }

  function password(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-in-password')!;
  }

  function submitButton(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[type="submit"]')!;
  }

  function toggle(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[aria-controls="sign-in-password"]')!;
  }

  function emailError(): string | undefined {
    return query('#sign-in-email-error')?.textContent?.trim();
  }

  function passwordError(): string | undefined {
    return query('#sign-in-password-error')?.textContent?.trim();
  }

  function formMessage(): HTMLElement | null {
    return query<HTMLElement>('app-banner.banner-danger');
  }

  function link(text: string): HTMLAnchorElement | undefined {
    return [...root().querySelectorAll('a')].find((a) => a.textContent?.trim() === text);
  }

  /** Lets the awaited sign-in call finish, then renders. */
  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function type(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await stable();
  }

  async function fill(emailValue: string, passwordValue: string) {
    await type(email(), emailValue);
    await type(password(), passwordValue);
  }

  async function submit() {
    submitButton().click();
    await stable();
  }

  async function fail(error: unknown) {
    response.error(error);
    await stable();
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  it('shows the layout: title, lead, both fields, links and button', () => {
    expect(query('h1')?.textContent).toBe('Sign in');
    expect(query('.lead')?.textContent).toBe(
      'Welcome back. Sign in to see your jobs, estimates and invoices.',
    );
    expect(query('label[for="sign-in-email"]')?.textContent).toBe('Email');
    expect(query('label[for="sign-in-password"]')?.textContent).toBe('Password');
    expect(email().placeholder).toBe('name@example.com');
    expect(password().placeholder).toBe('************');
    expect(query('.switch')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'New here? Create an account',
    );
    expect(submitButton().textContent?.trim()).toBe('Sign in');
    // No password rule hint: sign-in does not choose a password.
    expect(root().textContent).not.toContain('At least 8 characters');
    expect(emailError()).toBeUndefined();
    expect(passwordError()).toBeUndefined();
  });

  it('titles the page', () => {
    expect(TestBed.inject(Title).getTitle()).toBe('Sign in');
  });

  it('links "Forgot password?" to reset password and "Create an account" to sign-up', () => {
    expect(link('Forgot password?')?.getAttribute('href')).toBe('/reset-password');
    expect(link('Create an account')?.getAttribute('href')).toBe('/sign-up');
  });

  it('sets up the fields for the keyboard and password managers', () => {
    expect(email().type).toBe('email');
    expect(email().getAttribute('autocomplete')).toBe('email');
    expect(email().getAttribute('autocapitalize')).toBe('none');
    expect(email().getAttribute('spellcheck')).toBe('false');
    expect(password().type).toBe('password');
    expect(password().getAttribute('autocomplete')).toBe('current-password');
    expect(password().getAttribute('aria-describedby')).toBeNull();
  });

  it('shows and hides the password', async () => {
    await type(password(), 'secret');

    toggle().click();
    await stable();
    expect(password().type).toBe('text');
    expect(toggle().textContent?.replace(/\s+/g, ' ').trim()).toBe('Hide password');

    toggle().click();
    await stable();
    expect(password().type).toBe('password');
    expect(toggle().textContent?.replace(/\s+/g, ' ').trim()).toBe('Show password');
    expect(password().value).toBe('secret');
  });

  it('shows no error while the user types or leaves a field before the first Sign in', async () => {
    await fill('frank@', '');
    email().dispatchEvent(new Event('blur'));
    await stable();

    expect(emailError()).toBeUndefined();
    expect(passwordError()).toBeUndefined();
    expect(email().getAttribute('aria-invalid')).toBeNull();
  });

  it('sends nothing and shows both errors with focus on Email when both are invalid', async () => {
    await submit();

    expect(signIn).not.toHaveBeenCalled();
    expect(emailError()).toBe('Enter an email like name@example.com.');
    expect(passwordError()).toBe('Password is required.');
    expect(email().getAttribute('aria-invalid')).toBe('true');
    expect(email().getAttribute('aria-describedby')).toBe('sign-in-email-error');
    expect(password().getAttribute('aria-invalid')).toBe('true');
    expect(password().getAttribute('aria-describedby')).toBe('sign-in-password-error');
    expect(document.activeElement).toBe(email());
  });

  it('sends nothing for a bad email and puts focus on Email', async () => {
    await fill('frank@', 'secret');
    await submit();

    expect(signIn).not.toHaveBeenCalled();
    expect(emailError()).toBe('Enter an email like name@example.com.');
    expect(passwordError()).toBeUndefined();
    expect(document.activeElement).toBe(email());
  });

  it('sends nothing for an empty password and puts focus on Password', async () => {
    await fill('frank@x.com', '');
    await submit();

    expect(signIn).not.toHaveBeenCalled();
    expect(emailError()).toBeUndefined();
    expect(passwordError()).toBe('Password is required.');
    expect(document.activeElement).toBe(password());
  });

  it('sends a short password: only the server judges it', async () => {
    await fill('frank@x.com', 'abc');
    await submit();

    expect(signIn).toHaveBeenCalledExactlyOnceWith({ email: 'frank@x.com', password: 'abc' });
    expect(passwordError()).toBeUndefined();
  });

  it('hides each error as soon as its field is fixed', async () => {
    await submit();

    await type(email(), 'frank@x.com');
    expect(emailError()).toBeUndefined();
    expect(email().getAttribute('aria-invalid')).toBeNull();

    await type(password(), 'secret');
    expect(passwordError()).toBeUndefined();
    expect(password().getAttribute('aria-invalid')).toBeNull();
  });

  it('sends one request with the trimmed email, signs the user in and opens the app', async () => {
    await fill(' frank@x.com ', 'Abcdefg1');
    await submit();

    // The field shows what is sent.
    expect(email().value).toBe('frank@x.com');
    response.next(RESPONSE);
    response.complete();
    await stable();

    expect(signIn).toHaveBeenCalledExactlyOnceWith({ email: 'frank@x.com', password: 'Abcdefg1' });
    expect(TestBed.inject(AuthService).getValidAccessToken()).toBe(RESPONSE.accessToken);
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe(RESPONSE.refreshToken);
    // The guard on / let the user in: / opens the first tab of the signed-in shell.
    expect(url()).toBe(firstTabUrl(PROVIDER_ROUTES));
  });

  it('sends the form on Enter (the form is submitted without the button)', async () => {
    await fill('frank@x.com', 'secret');

    // What the browser does when Enter is pressed in a field: it submits the form.
    query<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await stable();

    expect(signIn).toHaveBeenCalledExactlyOnceWith({ email: 'frank@x.com', password: 'secret' });
  });

  it('disables the button, shows a spinner and says it is working while sending', async () => {
    await fill('frank@x.com', 'secret');
    await submit();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(submitButton().querySelector('app-spinner')).not.toBeNull();
    expect(query('[role="status"]')?.textContent?.trim()).toBe('Signing you in…');
    expect(email().readOnly).toBe(true);
    expect(password().readOnly).toBe(true);

    await submit();
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it('says nothing in the status line when not sending', () => {
    expect(query('[role="status"]')?.textContent?.trim()).toBe('');
  });

  it('shows "Email or password is incorrect." for the whole form, marking neither field', async () => {
    await fill('frank@x.com', 'wrong-password');
    await submit();

    await fail(problem(401, 'auth.invalid_credentials'));

    expect(url()).toBe('/sign-in');
    expect(formMessage()?.textContent?.trim()).toBe(WRONG_CREDENTIALS);
    expect(formMessage()?.classList).toContain('banner-danger');
    expect(formMessage()?.getAttribute('role')).toBe('alert');
    expect(document.activeElement).toBe(formMessage());
    // A message for the whole form: neither field is marked, and there is no "Create an account" link in it.
    expect(formMessage()?.querySelector('a')).toBeNull();
    expect(emailError()).toBeUndefined();
    expect(passwordError()).toBeUndefined();
    expect(email().getAttribute('aria-invalid')).toBeNull();
    expect(password().getAttribute('aria-invalid')).toBeNull();
    // The input is kept, and no session is stored.
    expect(email().value).toBe('frank@x.com');
    expect(password().value).toBe('wrong-password');
    expect(submitButton().disabled).toBe(false);
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it.each([
    [
      '400',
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
  ])('shows a form message for %s and keeps the input', async (_, error, message) => {
    await fill('frank@x.com', 'secret');
    await submit();

    await fail(error);

    expect(formMessage()?.textContent?.trim()).toBe(message);
    expect(document.activeElement).toBe(formMessage());
    expect(email().value).toBe('frank@x.com');
    expect(password().value).toBe('secret');
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('says the email has no account and keeps the input (1.4-T5)', async () => {
    await fill('frank@x.com', 'secret');
    await submit();

    await fail(problem(400, 'auth.account_not_found'));

    expect(url()).toBe('/sign-in');
    const message = formMessage();
    expect(message?.textContent?.trim()).toBe(ACCOUNT_NOT_FOUND);
    expect(message?.getAttribute('role')).toBe('alert');
    // No link in the message: "New here? Create an account" is already below the form.
    expect(message?.querySelector('a')).toBeNull();
    expect(link('Create an account')?.getAttribute('href')).toBe('/sign-up');
    expect(document.activeElement).toBe(message);
    expect(emailError()).toBeUndefined();
    expect(email().value).toBe('frank@x.com');
    expect(password().value).toBe('secret');
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  describe('expired session (1.3-T4)', () => {
    const EXPIRED_TEXT = 'Please sign in again. Your drafts are saved.';

    function infoBanner(): HTMLElement | null {
      return query<HTMLElement>('app-banner.banner-info');
    }

    it('shows no banner without a reason', () => {
      expect(infoBanner()).toBeNull();
      expect(root().textContent).not.toContain('Please sign in again');
    });

    it('shows the info banner for reason=expired', async () => {
      await harness.navigateByUrl('/sign-in?reason=expired');

      expect(infoBanner()?.textContent?.trim()).toBe(EXPIRED_TEXT);
      expect(infoBanner()?.getAttribute('role')).toBe('status');
      expect(query('app-banner.banner-danger')).toBeNull();
    });

    it.each(['other', 'EXPIRED', 'expired ', ''])('shows nothing for reason=%j', async (reason) => {
      await harness.navigateByUrl(`/sign-in?reason=${encodeURIComponent(reason)}`);

      expect(infoBanner()).toBeNull();
    });

    it('shows nothing for a returnUrl without a reason', async () => {
      await harness.navigateByUrl('/sign-in?returnUrl=%2Fmore');

      expect(infoBanner()).toBeNull();
    });

    it('keeps the banner next to a failed sign-in message', async () => {
      await harness.navigateByUrl('/sign-in?reason=expired');
      await fill('frank@x.com', 'wrong-password');
      await submit();
      await fail(problem(401, 'auth.invalid_credentials'));

      expect(infoBanner()?.textContent?.trim()).toBe(EXPIRED_TEXT);
      expect(query('app-banner.banner-danger')?.textContent?.trim()).toBe(WRONG_CREDENTIALS);
    });

    it('returns to the returnUrl after sign-in', async () => {
      await harness.navigateByUrl('/sign-in?reason=expired&returnUrl=%2Fmore%3Fx%3D1');
      await fill('frank@x.com', 'Abcdefg1');
      await submit();

      response.next(RESPONSE);
      response.complete();
      await stable();

      expect(url()).toBe('/more?x=1');
    });

    it('returns to the Job page from an email link after sign-in, not to Home or the first tab (6.6-T1)', async () => {
      const jobUrl = '/jobs/0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d';
      await harness.navigateByUrl(`/sign-in?returnUrl=${encodeURIComponent(jobUrl)}`);
      await fill('frank@x.com', 'Abcdefg1');
      await submit();

      response.next(RESPONSE);
      response.complete();
      await stable();

      expect(url()).toBe(jobUrl);
    });

    it.each(['//evil.com', 'https://evil.com', '/\\evil.com', '/sign-in', '/sign-up', ''])(
      'lands on the first tab for the bad returnUrl %j',
      async (returnUrl) => {
        await harness.navigateByUrl(`/sign-in?returnUrl=${encodeURIComponent(returnUrl)}`);
        await fill('frank@x.com', 'Abcdefg1');
        await submit();

        response.next(RESPONSE);
        response.complete();
        await stable();

        expect(url()).toBe(firstTabUrl(PROVIDER_ROUTES));
      },
    );
  });

  it('removes the form message on the next Sign in and sends again', async () => {
    await fill('frank@x.com', 'wrong-password');
    await submit();
    await fail(problem(401, 'auth.invalid_credentials'));

    await submit();

    expect(formMessage()).toBeNull();
    expect(signIn).toHaveBeenCalledTimes(2);

    // A second failure shows the message again and moves focus to it again.
    await fail(problem(401, 'auth.invalid_credentials'));

    expect(formMessage()?.textContent?.trim()).toBe(WRONG_CREDENTIALS);
    expect(document.activeElement).toBe(formMessage());
  });
});
