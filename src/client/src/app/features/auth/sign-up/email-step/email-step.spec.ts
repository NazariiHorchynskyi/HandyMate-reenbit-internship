import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { AccessTokenResponse, AuthClient } from '../../../../api/generated/api-client';
import { SIGN_UP_ROUTES } from '../sign-up.routes';

describe('EmailStep', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sign-up', children: SIGN_UP_ROUTES }]),
        {
          provide: AuthClient,
          useValue: { signUp: vi.fn(() => new Subject<AccessTokenResponse>()) },
        },
      ],
    });
    harness = await RouterTestingHarness.create('/sign-up');
  });

  function query<T extends Element>(selector: string): T | null {
    return (harness.routeNativeElement as HTMLElement).querySelector<T>(selector);
  }

  function input(): HTMLInputElement {
    return query<HTMLInputElement>('#sign-up-email')!;
  }

  function errorText(): string | undefined {
    return query('#sign-up-email-error')?.textContent?.trim();
  }

  async function type(value: string) {
    input().value = value;
    input().dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  async function submit() {
    query<HTMLButtonElement>('button[type="submit"]')!.click();
    await harness.fixture.whenStable();
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  it('shows the email step of the layout', () => {
    expect(query('h1')?.textContent).toBe("What's your email?");
    expect(query('label[for="sign-up-email"]')?.textContent).toBe('Email');
    expect(query('.step')?.textContent).toBe('Step 1 of 2');
    expect(query('button[type="submit"]')?.textContent?.trim()).toBe('Continue');
  });

  it('sets up the email field for the keyboard and autofill', () => {
    expect(input().type).toBe('email');
    expect(input().getAttribute('autocomplete')).toBe('email');
    expect(input().getAttribute('autocapitalize')).toBe('none');
    expect(input().getAttribute('spellcheck')).toBe('false');
  });

  it('links Back and "Sign in" to the sign-in page', () => {
    expect(query('a[aria-label="Back"]')?.getAttribute('href')).toBe('/sign-in');
    const signIn = [...(harness.routeNativeElement as HTMLElement).querySelectorAll('a')].find(
      (link) => link.textContent?.trim() === 'Sign in',
    );
    expect(signIn?.getAttribute('href')).toBe('/sign-in');
  });

  it('shows no error while the user types before the first Continue', async () => {
    await type('frank@');

    expect(errorText()).toBeUndefined();
    expect(input().getAttribute('aria-invalid')).toBeNull();
  });

  it('stays on step 1 with the error under the field and focus on it for a bad email', async () => {
    await type('frank@');
    await submit();

    expect(url()).toBe('/sign-up');
    expect(errorText()).toBe('Enter an email like name@example.com.');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')).toBe('sign-up-email-error');
    expect(document.activeElement).toBe(input());
    expect(input().value).toBe('frank@');
  });

  it('hides the error as soon as the email is fixed', async () => {
    await type('frank@');
    await submit();

    await type('frank@x.com');

    expect(errorText()).toBeUndefined();
    expect(input().getAttribute('aria-invalid')).toBeNull();
  });

  it('shows the error for an empty email', async () => {
    await submit();

    expect(errorText()).toBe('Enter an email like name@example.com.');
  });

  it('trims a valid email, keeps it and goes to the password step', async () => {
    await type(' frank@x.com ');
    await submit();

    expect(url()).toBe('/sign-up/password');
    expect(query('.email')?.textContent).toBe('frank@x.com');
  });

  it('keeps the email when the user goes Back from step 2', async () => {
    await type('frank@x.com');
    await submit();

    query<HTMLAnchorElement>('a[aria-label="Back"]')!.click();
    await harness.fixture.whenStable();

    expect(url()).toBe('/sign-up');
    expect(input().value).toBe('frank@x.com');
    expect(document.activeElement).toBe(input());
  });
});
