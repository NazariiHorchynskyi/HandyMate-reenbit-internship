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
  SignUpRequest,
  SwaggerException,
} from '../../../../api/generated/api-client';
import { routes } from '../../../../app.routes';
import { AuthService } from '../../../../auth/auth.service';
import { REFRESH_TOKEN_KEY } from '../../../../auth/token-storage';

// Valid from now on: an expired access token would make the guard on /onboarding try a real refresh.
const RESPONSE: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
};

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('SignUpPage', () => {
  let harness: RouterTestingHarness;
  let signUp: Mock<(request: SignUpRequest) => Observable<AuthSessionResponse>>;
  let response: Subject<AuthSessionResponse>;

  beforeEach(async () => {
    signUp = vi.fn<(request: SignUpRequest) => Observable<AuthSessionResponse>>(() => {
      response = new Subject<AuthSessionResponse>();
      return response;
    });
    TestBed.configureTestingModule({
      // The app's own routes, so the lazy /sign-up route is covered too.
      providers: [provideRouter(routes), { provide: AuthClient, useValue: { signUp } }],
    });
    harness = await RouterTestingHarness.create('/sign-up');
  });

  // Sign-up stores the refresh token through the real AuthService and TokenStorage.
  afterEach(() => localStorage.clear());

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function email(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-up-email')!;
  }

  function password(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-up-password')!;
  }

  function confirmPassword(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-up-confirm-password')!;
  }

  function confirmToggle(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[aria-controls="sign-up-confirm-password"]')!;
  }

  function confirmPasswordError(): string | undefined {
    return query('#sign-up-confirm-password-error')?.textContent?.trim();
  }

  function submitButton(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[type="submit"]')!;
  }

  function toggle(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[aria-controls="sign-up-password"]')!;
  }

  function emailError(): string | undefined {
    return query('#sign-up-email-error')?.textContent?.trim();
  }

  function passwordError(): string | undefined {
    return query('#sign-up-password-error')?.textContent?.trim();
  }

  /** The errors listed under the password, one per line. */
  function passwordErrors(): string[] {
    return [...root().querySelectorAll('#sign-up-password-error li')].map(
      (item) => item.textContent?.trim() ?? '',
    );
  }

  function formMessage(): HTMLElement | null {
    return query<HTMLElement>('app-banner.banner-danger');
  }

  /** Lets the awaited sign-up call finish, then renders. */
  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function type(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await stable();
  }

  /** Types all three fields; the confirmation is the password unless the test says otherwise. */
  async function fill(emailValue: string, passwordValue: string, confirmValue = passwordValue) {
    await type(email(), emailValue);
    await type(password(), passwordValue);
    await type(confirmPassword(), confirmValue);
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

  it('shows the layout: title, lead, both fields, hint, sign-in link and button', () => {
    expect(query('h1')?.textContent).toBe('Create your account');
    expect(query('.lead')?.textContent).toBe(
      'Set up your account to start sending estimates and invoices.',
    );
    expect(query('label[for="sign-up-email"]')?.textContent).toBe('Email');
    expect(query('label[for="sign-up-password"]')?.textContent).toBe('Password');
    expect(email().placeholder).toBe('name@example.com');
    expect(password().placeholder).toBe('************');
    expect(query('#sign-up-password-hint')?.textContent).toBe(
      'At least 8 characters, with a capital letter and a digit.',
    );
    expect(query('#sign-up-password-error')).toBeNull();
    expect(submitButton().textContent?.trim()).toBe('Create account');
    expect(query('[aria-label="Back"]')).toBeNull();
    expect(query('.step')).toBeNull();
  });

  it('titles the page', () => {
    expect(TestBed.inject(Title).getTitle()).toBe('Sign up');
  });

  it('links "Sign in" to the sign-in page', () => {
    const signIn = [...root().querySelectorAll('a')].find(
      (link) => link.textContent?.trim() === 'Sign in',
    );
    expect(signIn?.getAttribute('href')).toBe('/sign-in');
  });

  it('sets up the fields for the keyboard and password managers', () => {
    expect(email().type).toBe('email');
    expect(email().getAttribute('autocomplete')).toBe('email');
    expect(email().getAttribute('autocapitalize')).toBe('none');
    expect(email().getAttribute('spellcheck')).toBe('false');
    expect(password().type).toBe('password');
    expect(password().getAttribute('autocomplete')).toBe('new-password');
    expect(password().getAttribute('aria-describedby')).toBe('sign-up-password-hint');
  });

  it('shows and hides the password', async () => {
    await type(password(), 'Abcdefg1');

    toggle().click();
    await stable();
    expect(password().type).toBe('text');
    expect(toggle().textContent?.replace(/\s+/g, ' ').trim()).toBe('Hide password');

    toggle().click();
    await stable();
    expect(password().type).toBe('password');
    expect(toggle().textContent?.replace(/\s+/g, ' ').trim()).toBe('Show password');
    expect(password().value).toBe('Abcdefg1');
  });

  it('shows no error while the user types before the first Create account', async () => {
    await fill('frank@', 'abc');

    expect(emailError()).toBeUndefined();
    expect(passwordError()).toBeUndefined();
  });

  it('shows no error when the user leaves a field before the first Create account', async () => {
    await type(email(), 'frank@');
    email().dispatchEvent(new Event('blur'));
    await stable();

    expect(emailError()).toBeUndefined();
    expect(email().getAttribute('aria-invalid')).toBeNull();
  });

  it.each([
    ['too short', 'Abc1', ['Use at least 8 characters.']],
    ['no capital letter', 'abcdefg1', ['Add a capital letter (A–Z).']],
    ['no digit', 'Abcdefgh', ['Add a digit (0–9).']],
    [
      'no capital letter and no digit',
      'abcdefgh',
      ['Add a capital letter (A–Z).', 'Add a digit (0–9).'],
    ],
    [
      'nothing met',
      'abc',
      ['Use at least 8 characters.', 'Add a capital letter (A–Z).', 'Add a digit (0–9).'],
    ],
  ])('lists one error per failed rule for a password with %s', async (_, value, errors) => {
    await fill('frank@x.com', value);
    await submit();

    expect(signUp).not.toHaveBeenCalled();
    expect(passwordErrors()).toEqual(errors);
    expect(password().getAttribute('aria-invalid')).toBe('true');
    expect(password().getAttribute('aria-describedby')).toBe(
      'sign-up-password-hint sign-up-password-error',
    );
    expect(document.activeElement).toBe(password());
  });

  it('removes each error from the list as soon as its rule is met', async () => {
    await fill('frank@x.com', 'abc');
    await submit();

    await type(password(), 'abcdefgh');
    expect(passwordErrors()).toEqual(['Add a capital letter (A–Z).', 'Add a digit (0–9).']);

    await type(password(), 'Abcdefgh');
    expect(passwordErrors()).toEqual(['Add a digit (0–9).']);

    await type(password(), 'Abcdefg1');
    expect(passwordErrors()).toEqual([]);
    expect(query('#sign-up-password-error')).toBeNull();
    expect(password().getAttribute('aria-invalid')).toBeNull();
  });

  it('lists the length limit for a password over 128 characters', async () => {
    await fill('frank@x.com', 'A1' + 'a'.repeat(127));
    await submit();

    expect(signUp).not.toHaveBeenCalled();
    expect(passwordErrors()).toEqual(['This is too long. Please shorten it.']);
  });

  it('sends nothing and shows both errors with focus on Email when both are invalid', async () => {
    await fill('frank@', 'abcdefgh');
    await submit();

    expect(signUp).not.toHaveBeenCalled();
    expect(emailError()).toBe('Enter an email like name@example.com.');
    expect(passwordErrors()).toEqual(['Add a capital letter (A–Z).', 'Add a digit (0–9).']);
    expect(email().getAttribute('aria-invalid')).toBe('true');
    expect(email().getAttribute('aria-describedby')).toBe('sign-up-email-error');
    expect(password().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(email());
  });

  it('puts focus on Password when only the password is invalid', async () => {
    await fill('frank@x.com', 'abcdefgh');
    await submit();

    expect(signUp).not.toHaveBeenCalled();
    expect(emailError()).toBeUndefined();
    expect(document.activeElement).toBe(password());
  });

  it('hides each error as soon as its field is fixed', async () => {
    await fill('frank@', 'abcdefgh');
    await submit();

    await type(email(), 'frank@x.com');
    expect(emailError()).toBeUndefined();
    expect(email().getAttribute('aria-invalid')).toBeNull();

    await type(password(), 'Abcdefg1');
    expect(passwordError()).toBeUndefined();
    expect(password().getAttribute('aria-invalid')).toBeNull();
  });

  it('sends one request with the trimmed email, signs the user in', async () => {
    await fill(' frank@x.com ', 'Abcdefg1');
    await submit();

    response.next(RESPONSE);
    response.complete();
    await stable();

    expect(signUp).toHaveBeenCalledTimes(1);
    expect(signUp).toHaveBeenCalledWith({
      email: 'frank@x.com',
      password: 'Abcdefg1',
      timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    // The same session as after sign-in: the access token in memory, the refresh token in storage.
    expect(TestBed.inject(AuthService).getValidAccessToken()).toBe(RESPONSE.accessToken);
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe(RESPONSE.refreshToken);
    // The guard on /onboarding let the new user in: P-02 opens right after sign-up (Design Note 1.5-T2).
    expect(url()).toBe('/onboarding');
  });

  it('disables the button, shows a spinner and says it is working while sending', async () => {
    await fill('frank@x.com', 'Abcdefg1');
    await submit();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(submitButton().querySelector('app-spinner')).not.toBeNull();
    expect(query('[role="status"]')?.textContent?.trim()).toBe('Creating your account…');
    expect(email().readOnly).toBe(true);
    expect(password().readOnly).toBe(true);

    await submit();
    expect(signUp).toHaveBeenCalledTimes(1);
  });

  it('says nothing in the status line when not sending', () => {
    expect(query('[role="status"]')?.textContent?.trim()).toBe('');
  });

  it('shows the generic D6 message under Email when the email is in use', async () => {
    await fill('taken@x.com', 'Abcdefg1');
    await submit();

    await fail(problem(400, 'auth.sign_up_failed'));

    expect(url()).toBe('/sign-up');
    expect(emailError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_sign_up_failed]);
    expect(emailError()).not.toMatch(/registered|already|exists/i);
    expect(email().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(email());
    expect(email().value).toBe('taken@x.com');
    expect(password().value).toBe('Abcdefg1');
    expect(submitButton().disabled).toBe(false);
  });

  it('keeps the server email error when Create account is pressed without editing', async () => {
    await fill('taken@x.com', 'Abcdefg1');
    await submit();
    await fail(problem(400, 'auth.sign_up_failed'));

    await submit();

    expect(signUp).toHaveBeenCalledTimes(1);
    expect(emailError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_sign_up_failed]);

    await type(email(), 'frank@x.com');
    expect(emailError()).toBeUndefined();
    expect(email().getAttribute('aria-invalid')).toBeNull();
  });

  it('shows server field errors under their fields', async () => {
    await fill('frank@x.com', 'Abcdefg1');
    await submit();

    await fail(
      problem(400, 'validation.failed', [{ field: 'password', code: 'auth.password_too_weak' }]),
    );

    expect(passwordError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak]);
    expect(document.activeElement).toBe(password());

    await type(password(), 'Bcdefgh2');
    expect(passwordError()).toBeUndefined();
    expect(password().getAttribute('aria-invalid')).toBeNull();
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
  ])('shows a form message for %s and keeps the input', async (_, error, message) => {
    await fill('frank@x.com', 'Abcdefg1');
    await submit();

    await fail(error);

    expect(formMessage()?.textContent?.trim()).toBe(message);
    expect(formMessage()?.classList).toContain('banner-danger');
    expect(formMessage()?.getAttribute('role')).toBe('alert');
    expect(document.activeElement).toBe(formMessage());
    expect(email().value).toBe('frank@x.com');
    expect(password().value).toBe('Abcdefg1');
  });

  it('removes the form message on the next Create account', async () => {
    await fill('frank@x.com', 'Abcdefg1');
    await submit();
    await fail(problem(429, 'rate_limit.exceeded'));

    await submit();

    expect(formMessage()).toBeNull();
    expect(signUp).toHaveBeenCalledTimes(2);
  });

  it('shows Confirm password under the password hint, without a hint of its own', () => {
    expect(query('label[for="sign-up-confirm-password"]')?.textContent).toBe('Confirm password');
    expect(confirmPassword().type).toBe('password');
    expect(confirmPassword().getAttribute('autocomplete')).toBe('new-password');
    expect(confirmPassword().getAttribute('aria-describedby')).toBeNull();
    const hint = query('#sign-up-password-hint')!;
    expect(
      hint.compareDocumentPosition(confirmPassword()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(confirmPasswordError()).toBeUndefined();
  });

  it('shows and hides each password on its own', async () => {
    await fill('frank@x.com', 'Abcdefg1');
    confirmToggle().click();
    await stable();
    expect(confirmPassword().type).toBe('text');
    expect(password().type).toBe('password');
    toggle().click();
    await stable();
    expect(password().type).toBe('text');
    confirmToggle().click();
    await stable();
    expect(confirmPassword().type).toBe('password');
    expect(password().type).toBe('text');
    expect(confirmPassword().value).toBe('Abcdefg1');
  });

  it(`sends nothing and shows "Passwords don't match." when the confirmation differs`, async () => {
    await fill('frank@x.com', 'Abcdefg1', 'Abcdefg2');
    await submit();
    expect(signUp).not.toHaveBeenCalled();
    expect(confirmPasswordError()).toBe("Passwords don't match.");
    expect(passwordError()).toBeUndefined();
    expect(confirmPassword().getAttribute('aria-invalid')).toBe('true');
    expect(confirmPassword().getAttribute('aria-describedby')).toBe(
      'sign-up-confirm-password-error',
    );
    expect(document.activeElement).toBe(confirmPassword());
  });

  it('shows no mismatch while the user types before the first Create account', async () => {
    await fill('frank@x.com', 'Abcdefg1', 'Abc');
    expect(confirmPasswordError()).toBeUndefined();
  });

  it('treats an empty confirmation as a mismatch', async () => {
    await fill('frank@x.com', 'Abcdefg1', '');
    await submit();
    expect(signUp).not.toHaveBeenCalled();
    expect(confirmPasswordError()).toBe("Passwords don't match.");
  });

  it('keeps focus on Password when both the password and the confirmation are wrong', async () => {
    await fill('frank@x.com', 'abcdefgh', 'Abcdefg1');
    await submit();
    expect(confirmPasswordError()).toBe("Passwords don't match.");
    expect(document.activeElement).toBe(password());
  });

  it('follows typing in both fields after the first Create account', async () => {
    await fill('frank@x.com', 'Abcdefg1', 'Abcdefg2');
    await submit();
    await type(confirmPassword(), 'Abcdefg1');
    expect(confirmPasswordError()).toBeUndefined();
    expect(confirmPassword().getAttribute('aria-invalid')).toBeNull();
    await type(password(), 'Abcdefg12');
    expect(confirmPasswordError()).toBe("Passwords don't match.");
    await type(password(), 'Abcdefg1');
    expect(confirmPasswordError()).toBeUndefined();
  });

  it('sends only one password when the two match', async () => {
    await fill('frank@x.com', 'Abcdefg1');
    await submit();
    expect(signUp).toHaveBeenCalledTimes(1);
    expect(signUp.mock.calls[0][0]).not.toHaveProperty('confirmPassword');
    expect(confirmPassword().readOnly).toBe(true);
  });
});
