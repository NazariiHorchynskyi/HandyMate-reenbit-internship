import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../../api/error-messages';
import {
  AccessTokenResponse,
  ApiProblemDetailsCode,
  AuthClient,
  SignUpRequest,
  SwaggerException,
} from '../../../../api/generated/api-client';
import { InMemorySignUpSession } from '../sign-up-session';
import { SIGN_UP_ROUTES } from '../sign-up.routes';

const RESPONSE: AccessTokenResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: '2026-11-05T13:00:00Z',
};

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('PasswordStep', () => {
  let harness: RouterTestingHarness;
  let signUp: Mock<(request: SignUpRequest) => Observable<AccessTokenResponse>>;
  let response: Subject<AccessTokenResponse>;

  beforeEach(async () => {
    signUp = vi.fn<(request: SignUpRequest) => Observable<AccessTokenResponse>>(() => {
      response = new Subject<AccessTokenResponse>();
      return response;
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sign-up', children: SIGN_UP_ROUTES }]),
        { provide: AuthClient, useValue: { signUp } },
      ],
    });
    harness = await RouterTestingHarness.create('/sign-up');
    await typeInto('#sign-up-email', 'frank@x.com');
    await submit();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function password(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-up-password')!;
  }

  function submitButton(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[type="submit"]')!;
  }

  function toggle(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[aria-controls="sign-up-password"]')!;
  }

  function errorText(): string | undefined {
    return query('#sign-up-password-error')?.textContent?.trim();
  }

  function formMessage(): HTMLElement | null {
    return query<HTMLElement>('app-sign-up-form-message');
  }

  /** Lets the awaited sign-up call finish, then renders. */
  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function typeInto(selector: string, value: string) {
    const field = query<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await stable();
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

  it('shows the password step for the email from step 1', () => {
    expect(url()).toBe('/sign-up/password');
    expect(query('h1')?.textContent).toBe('Create a password');
    expect(query('.email')?.textContent).toBe('frank@x.com');
    expect(query('.for a')?.textContent).toBe('Change email');
    expect(query('.for a')?.getAttribute('href')).toBe('/sign-up');
    expect(query('.step')?.textContent).toBe('Step 2 of 2');
    expect(query('a[aria-label="Back"]')?.getAttribute('href')).toBe('/sign-up');
  });

  it('states the whole D2 rule in the hint', () => {
    expect(query('#sign-up-password-hint')?.textContent).toBe(
      'At least 8 characters, with a capital letter and a digit.',
    );
    expect(password().getAttribute('aria-describedby')).toBe('sign-up-password-hint');
  });

  it('sets up the field for password managers', () => {
    expect(password().type).toBe('password');
    expect(password().getAttribute('autocomplete')).toBe('new-password');
    const username = query<HTMLInputElement>('input[autocomplete="username"]')!;
    expect(username.value).toBe('frank@x.com');
    expect(username.hidden).toBe(true);
  });

  it('puts focus in the password field', () => {
    expect(document.activeElement).toBe(password());
  });

  it('shows and hides the password', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');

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

  it('sends nothing for a weak password and shows the D2 error under the hint', async () => {
    await typeInto('#sign-up-password', 'abcdefgh');
    await submit();

    expect(signUp).not.toHaveBeenCalled();
    expect(errorText()).toBe('Use at least 8 characters, with a capital letter and a digit.');
    expect(password().getAttribute('aria-invalid')).toBe('true');
    expect(password().getAttribute('aria-describedby')).toBe(
      'sign-up-password-hint sign-up-password-error',
    );
    expect(document.activeElement).toBe(password());
  });

  it('hides the error as soon as the password meets the rule', async () => {
    await typeInto('#sign-up-password', 'abcdefgh');
    await submit();

    await typeInto('#sign-up-password', 'Abcdefg1');

    expect(errorText()).toBeUndefined();
  });

  it('disables the button and shows a spinner while sending', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    expect(signUp).toHaveBeenCalledTimes(1);
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(submitButton().querySelector('app-spinner')).not.toBeNull();
    expect(query('[role="status"]')?.textContent?.trim()).toBe('Creating your account…');

    await submit();
    expect(signUp).toHaveBeenCalledTimes(1);
  });

  it('says nothing in the status line when not sending', () => {
    expect(query('[role="status"]')?.textContent?.trim()).toBe('');
  });

  it('turns off Back and Change email while sending', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    const back = query('a[aria-label="Back"]')!;
    const change = query('.for a')!;
    expect(back.hasAttribute('href')).toBe(false);
    expect(back.getAttribute('aria-disabled')).toBe('true');
    expect(change.hasAttribute('href')).toBe(false);
    expect(change.getAttribute('aria-disabled')).toBe('true');

    await fail(problem(400, 'auth.sign_up_failed'));
    expect(query('a[aria-label="Back"]')?.getAttribute('href')).toBe('/sign-up');
    expect(query('.for a')?.getAttribute('href')).toBe('/sign-up');
  });

  it('signs the user in and goes to / on success', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    response.next(RESPONSE);
    response.complete();
    await stable();

    expect(signUp).toHaveBeenCalledWith({
      email: 'frank@x.com',
      password: 'Abcdefg1',
      timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    expect(TestBed.inject(InMemorySignUpSession).session()).toEqual(RESPONSE);
    expect(url()).toBe('/');
  });

  it('shows the generic D6 message on step 2 when the email is in use', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    await fail(problem(400, 'auth.sign_up_failed'));

    expect(url()).toBe('/sign-up/password');
    expect(formMessage()?.textContent?.trim()).toBe(
      "We couldn't create an account. If this is your email, sign in or reset your password.",
    );
    expect(formMessage()?.getAttribute('role')).toBe('alert');
    expect(document.activeElement).toBe(formMessage());
    expect(password().value).toBe('Abcdefg1');
    expect(submitButton().disabled).toBe(false);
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
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    await fail(error);

    expect(formMessage()?.textContent?.trim()).toBe(message);
    expect(document.activeElement).toBe(formMessage());
    expect(password().value).toBe('Abcdefg1');
  });

  it('shows a server error for the password under the field', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    await fail(
      problem(400, 'validation.failed', [{ field: 'password', code: 'auth.password_too_weak' }]),
    );

    expect(errorText()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Auth_password_too_weak]);
    expect(document.activeElement).toBe(password());

    await typeInto('#sign-up-password', 'Abcdefg12');

    expect(errorText()).toBeUndefined();
    expect(password().getAttribute('aria-invalid')).toBeNull();
  });

  it('goes back to step 1 with the server error under Email and the email kept', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();

    await fail(problem(400, 'validation.failed', [{ field: 'email', code: 'auth.email_invalid' }]));

    const email = query<HTMLInputElement>('#sign-up-email')!;
    expect(url()).toBe('/sign-up');
    expect(email.value).toBe('frank@x.com');
    expect(query('#sign-up-email-error')?.textContent?.trim()).toBe(
      ERROR_MESSAGES[ApiProblemDetailsCode.Auth_email_invalid],
    );
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(email);

    await typeInto('#sign-up-email', 'frank@franks-hvac.com');

    expect(query('#sign-up-email-error')).toBeNull();
    expect(email.getAttribute('aria-invalid')).toBeNull();
  });

  it('keeps the server email error when Continue is pressed without editing', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');
    await submit();
    await fail(problem(400, 'validation.failed', [{ field: 'email', code: 'auth.email_invalid' }]));

    await submit();

    expect(url()).toBe('/sign-up');
    expect(query('#sign-up-email-error')?.textContent?.trim()).toBe(
      ERROR_MESSAGES[ApiProblemDetailsCode.Auth_email_invalid],
    );
    expect(signUp).toHaveBeenCalledTimes(1);
  });

  it('keeps the typed password when the user changes the email and comes back', async () => {
    await typeInto('#sign-up-password', 'Abcdefg1');

    [...root().querySelectorAll('a')].find((link) => link.textContent?.includes('Change'))!.click();
    await stable();
    expect(url()).toBe('/sign-up');
    await typeInto('#sign-up-email', 'frank@franks-hvac.com');
    await submit();

    expect(query('.email')?.textContent).toBe('frank@franks-hvac.com');
    expect(password().value).toBe('Abcdefg1');
  });
});
