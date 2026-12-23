import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  AuthSessionResponse,
  MeClient,
  MeResponse,
  OnboardingRequest,
  ProviderProfileResponse,
  ProvidersClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../auth/auth.service';
import { PROVIDER_ROUTES, firstTabUrl } from '../../../layout/provider-shell/provider-routes';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = {
  email: 'frank@x.com',
  emailVerified: true,
  providerId: PROVIDER_ID,
  timeZoneId: 'America/Chicago',
};

// Valid from now on: an expired access token would make the guard try a real refresh.
const SESSION: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
};

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('OnboardingPage', () => {
  let harness: RouterTestingHarness;
  let completeOnboarding: Mock<
    (id: string, body: OnboardingRequest) => Observable<ProviderProfileResponse>
  >;
  let response: Subject<ProviderProfileResponse>;

  beforeEach(async () => {
    completeOnboarding = vi.fn(() => {
      response = new Subject<ProviderProfileResponse>();
      return response;
    });
    TestBed.configureTestingModule({
      // The app's own routes, so the lazy /onboarding route and its guard are covered too.
      providers: [
        provideRouter(routes),
        { provide: ProvidersClient, useValue: { completeOnboarding } },
        { provide: MeClient, useValue: { getMe: () => of(ME) } },
      ],
    });
    TestBed.inject(AuthService).setSession(SESSION);
    harness = await RouterTestingHarness.create('/onboarding');
  });

  afterEach(() => localStorage.clear());

  function root(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function businessName(): HTMLInputElement {
    return query<HTMLInputElement>('#onboarding-business-name')!;
  }

  function phone(): HTMLInputElement {
    return query<HTMLInputElement>('#onboarding-phone')!;
  }

  function continueButton(): HTMLButtonElement {
    return query<HTMLButtonElement>('button[type="submit"]')!;
  }

  function skipButton(): HTMLButtonElement {
    return query<HTMLButtonElement>('button.skip')!;
  }

  function businessNameError(): string | undefined {
    return query('#onboarding-business-name-error')?.textContent?.trim();
  }

  function phoneError(): string | undefined {
    return query('#onboarding-phone-error')?.textContent?.trim();
  }

  function formMessage(): HTMLElement | null {
    return query<HTMLElement>('app-banner.banner-danger');
  }

  /** Lets the awaited calls finish, then renders. */
  async function stable() {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function type(field: HTMLInputElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await stable();
  }

  async function fill(nameValue: string, phoneValue: string) {
    await type(businessName(), nameValue);
    await type(phone(), phoneValue);
  }

  async function submit() {
    continueButton().click();
    await stable();
  }

  async function succeed() {
    response.next({} as ProviderProfileResponse);
    response.complete();
    await stable();
  }

  async function fail(error: unknown) {
    response.error(error);
    await stable();
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  it('shows the layout: title, lead, both fields and both buttons, outside the shell', () => {
    expect(query('h1')?.textContent).toBe('Set up your business');
    expect(query('.lead')?.textContent).toBe(
      'Your customers see these on your estimates and invoices.',
    );
    expect(query('label[for="onboarding-business-name"]')?.textContent).toBe('Your business name');
    expect(query('label[for="onboarding-phone"]')?.textContent).toBe('Your phone');
    expect(continueButton().textContent?.trim()).toBe('Continue');
    expect(skipButton().textContent?.trim()).toBe('Skip for now');
    expect(skipButton().type).toBe('button');
    // One screen with two fields: no tab bar, no asterisk (every field is required).
    expect(root().localName).toBe('app-onboarding-page');
    expect(document.querySelector('app-main-nav')).toBeNull();
    expect(root().querySelectorAll('input')).toHaveLength(2);
    expect(root().textContent).not.toContain('*');
  });

  it('opens the right keypad and autofill on each field', () => {
    expect(businessName().type).toBe('text');
    expect(businessName().autocomplete).toBe('organization');
    expect(phone().type).toBe('tel');
    expect(phone().autocomplete).toBe('tel-national');
    expect(phone().placeholder).toBe('(555) 234-5678');
  });

  it('titles the page', () => {
    expect(TestBed.inject(Title).getTitle()).toBe('Set up your business');
  });

  it('shows no errors before the first Continue', async () => {
    await type(businessName(), 'a'.repeat(31));

    expect(businessNameError()).toBeUndefined();
    expect(phoneError()).toBeUndefined();
  });

  it('empty Continue shows both required errors, focuses the name and sends nothing', async () => {
    await submit();

    expect(businessNameError()).toBe(
      ERROR_MESSAGES[ApiProblemDetailsCode.Profile_business_name_required],
    );
    expect(phoneError()).toBe('Add your phone number.');
    expect(businessName().getAttribute('aria-invalid')).toBe('true');
    expect(businessName().getAttribute('aria-describedby')).toBe('onboarding-business-name-error');
    expect(phone().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(businessName());
    expect(completeOnboarding).not.toHaveBeenCalled();
    expect(url()).toBe('/onboarding');
  });

  it('with only the phone empty, shows "Add your phone number." and focuses the phone', async () => {
    await type(businessName(), 'Frank');
    await submit();

    expect(businessNameError()).toBeUndefined();
    expect(phoneError()).toBe('Add your phone number.');
    expect(document.activeElement).toBe(phone());
    expect(completeOnboarding).not.toHaveBeenCalled();
  });

  it('checks the name length and the phone format on the client', async () => {
    await fill('a'.repeat(31), '123');
    await submit();

    expect(businessNameError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long]);
    expect(phoneError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid]);
    expect(completeOnboarding).not.toHaveBeenCalled();
  });

  it('after the first Continue, the errors follow what is typed', async () => {
    await submit();
    await type(phone(), '(555) 234-5678');

    expect(phoneError()).toBeUndefined();
    expect(businessNameError()).toBeDefined();
  });

  it('Continue sends the cleaned values for the Provider from /api/me and lands on the first tab', async () => {
    await fill('  Frank’s   Heating ', ' (555) 234-5678 ');
    await submit();
    await succeed();

    expect(completeOnboarding).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
      businessName: "Frank's Heating",
      phone: '(555) 234-5678',
    });
    expect(url()).toBe(firstTabUrl(PROVIDER_ROUTES));
  });

  it('disables both buttons, shows a spinner and says it is working while saving', async () => {
    await fill('Frank', '5552345678');
    await submit();

    expect(continueButton().disabled).toBe(true);
    expect(continueButton().getAttribute('aria-busy')).toBe('true');
    expect(continueButton().querySelector('app-spinner')).not.toBeNull();
    expect(skipButton().disabled).toBe(true);
    expect(query('[role="status"]')?.textContent?.trim()).toBe('Saving your business details…');
    expect(businessName().readOnly).toBe(true);
    expect(phone().readOnly).toBe(true);

    await submit();
    expect(completeOnboarding).toHaveBeenCalledTimes(1);
  });

  it('says nothing in the status line when not saving', () => {
    expect(query('[role="status"]')?.textContent?.trim()).toBe('');
  });

  it('shows server field errors under the fields until the field is edited', async () => {
    await fill('Frank', '5552345678');
    await submit();
    await fail(
      problem(400, 'validation.failed', [
        { field: 'businessName', code: 'profile.too_long' },
        { field: 'phone', code: 'profile.phone_invalid' },
      ]),
    );

    expect(url()).toBe('/onboarding');
    expect(businessNameError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long]);
    expect(phoneError()).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid]);
    expect(document.activeElement).toBe(businessName());
    expect(continueButton().disabled).toBe(false);

    await type(businessName(), 'Frank H');
    expect(businessNameError()).toBeUndefined();
    expect(phoneError()).toBeDefined();
  });

  it('shows a lost connection as a danger banner that takes focus, keeping what was typed', async () => {
    await fill('Frank', '5552345678');
    await submit();
    await fail(new SwaggerException('x', 0, '', {}, null));

    expect(formMessage()?.textContent?.trim()).toBe(NETWORK_ERROR_MESSAGE);
    expect(formMessage()?.contains(document.activeElement)).toBe(true);
    expect(businessName().value).toBe('Frank');
    expect(phone().value).toBe('5552345678');
    expect(url()).toBe('/onboarding');
  });

  it('clears the banner on the next Continue', async () => {
    await fill('Frank', '5552345678');
    await submit();
    await fail(problem(500, 'server.unexpected'));
    expect(formMessage()).not.toBeNull();

    await submit();
    expect(formMessage()).toBeNull();
  });

  it('Skip for now goes to the first tab without validating or sending', async () => {
    await type(phone(), '123');

    skipButton().click();
    await stable();

    expect(completeOnboarding).not.toHaveBeenCalled();
    expect(url()).toBe(firstTabUrl(PROVIDER_ROUTES));
  });
});
