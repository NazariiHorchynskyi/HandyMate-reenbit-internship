import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  AuthSessionResponse,
  MeClient,
  MeResponse,
  ProviderProfileResponse,
  ProvidersClient,
  UpdateTaxAndTimeZoneRequest,
} from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../auth/auth.service';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = { email: 'frank@x.com', emailVerified: true, providerId: PROVIDER_ID };
const URL = '/more/tax-and-time-zone';

// Valid from now on: an expired access token would make the guard try a real refresh.
const SESSION: AuthSessionResponse = {
  accessToken: 'token',
  accessTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  refreshToken: 'refresh-token',
  refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
};

function profileWith(changes: Partial<ProviderProfileResponse> = {}): ProviderProfileResponse {
  return {
    id: PROVIDER_ID,
    timeZoneId: 'America/Chicago',
    trialStartedAt: '2026-11-01T00:00:00Z',
    businessName: "Frank's Heating",
    phones: [],
    address: undefined,
    email: undefined,
    taxName: 'Sales tax',
    taxRate: 8.5,
    version: 3,
    ...changes,
  } as ProviderProfileResponse;
}

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('TaxAndTimeZonePage', () => {
  let harness: RouterTestingHarness;
  let getProvider: Mock<(id: string) => Observable<ProviderProfileResponse>>;
  let updateTaxAndTimeZone: Mock<
    (id: string, body: UpdateTaxAndTimeZoneRequest) => Observable<ProviderProfileResponse>
  >;
  let stored: ProviderProfileResponse;
  let response: Subject<ProviderProfileResponse>;

  async function open(profile: ProviderProfileResponse = profileWith()): Promise<void> {
    stored = profile;
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(URL);
    await harness.fixture.whenStable();
  }

  beforeEach(() => {
    getProvider = vi.fn(() => of(stored));
    updateTaxAndTimeZone = vi.fn(() => {
      response = new Subject<ProviderProfileResponse>();
      return response;
    });
    TestBed.configureTestingModule({
      // The app's own routes, so the lazy route below More, its title and the shell's header are covered too.
      providers: [
        provideRouter(routes),
        { provide: ProvidersClient, useValue: { getProvider, updateTaxAndTimeZone } },
        { provide: MeClient, useValue: { getMe: () => of(ME) } },
      ],
    });
    TestBed.inject(AuthService).setSession(SESSION);
  });

  afterEach(() => localStorage.clear());

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function page(): HTMLElement {
    return root().querySelector<HTMLElement>('app-tax-and-time-zone-page')!;
  }

  function nameInput(): HTMLInputElement {
    return page().querySelector<HTMLInputElement>('#tax-name')!;
  }

  function rateInput(): HTMLInputElement {
    return page().querySelector<HTMLInputElement>('#tax-rate')!;
  }

  function zoneSelect(): HTMLSelectElement {
    return page().querySelector<HTMLSelectElement>('#time-zone')!;
  }

  function saveButton(): HTMLButtonElement {
    return page().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  }

  function errorTexts(): string[] {
    return [...page().querySelectorAll('.field-error span')].map((span) =>
      span.textContent!.trim(),
    );
  }

  /** The answer goes through the client, the service and the page (several awaits): a task, then the render. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  }

  async function type(input: HTMLInputElement | HTMLSelectElement, value: string): Promise<void> {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  }

  async function blur(input: HTMLInputElement): Promise<void> {
    input.dispatchEvent(new Event('blur'));
    await harness.fixture.whenStable();
  }

  async function save(): Promise<void> {
    saveButton().click();
    await harness.fixture.whenStable();
  }

  async function answer(profile: ProviderProfileResponse): Promise<void> {
    response.next(profile);
    response.complete();
    await settle();
  }

  describe('opening', () => {
    it('has the title "Tax and time zone" in the header and the browser tab, with Back', async () => {
      await open();

      expect(TestBed.inject(Title).getTitle()).toBe('Tax and time zone');
      expect(root().querySelector('app-screen-header h1')?.textContent?.trim()).toBe(
        'Tax and time zone',
      );
      expect(root().querySelector('app-screen-header [aria-label="Back"]')).not.toBeNull();
      // No header of its own: one h1 on the screen.
      expect(page().querySelector('h1')).toBeNull();
    });

    it('reads the profile of the Provider from /api/me', async () => {
      await open();

      expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
    });

    it('shows the saved name, the rate without extra zeros and the time zone', async () => {
      await open(
        profileWith({ taxName: 'Sales tax', taxRate: 8.875, timeZoneId: 'America/Denver' }),
      );

      expect(nameInput().value).toBe('Sales tax');
      expect(nameInput().disabled).toBe(false);
      expect(rateInput().value).toBe('8.875');
      expect(zoneSelect().value).toBe('America/Denver');
    });

    it('lists the 11 US time zones, Eastern first', async () => {
      await open();

      const options = [...zoneSelect().options];
      expect(options).toHaveLength(11);
      expect(options[0].textContent?.trim()).toBe('Eastern Time (ET)');
      expect(options[0].value).toBe('America/New_York');
    });

    it('shows rate 0 and the name empty and disabled when no tax is saved (first visit)', async () => {
      await open(profileWith({ taxName: undefined, taxRate: 0 }));

      expect(rateInput().value).toBe('0');
      expect(nameInput().value).toBe('');
      expect(nameInput().disabled).toBe(true);
    });

    it('preselects a US alias as the zone with the same offsets', async () => {
      await open(profileWith({ timeZoneId: 'America/Boise' }));

      expect(zoneSelect().value).toBe('America/Denver');
    });

    it('sends the matched zone for a US alias', async () => {
      await open(profileWith({ timeZoneId: 'America/Detroit' }));
      await save();

      expect(updateTaxAndTimeZone).toHaveBeenCalledWith(
        PROVIDER_ID,
        expect.objectContaining({ timeZoneId: 'America/New_York' }),
      );
    });

    it('labels the fields and the sections, with "%" outside the field', async () => {
      await open();

      expect([...page().querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual([
        'Tax',
        'Time zone',
      ]);
      expect(
        page().querySelector('label[for="tax-rate"]')?.textContent?.replace(/\s+/g, ' ').trim(),
      ).toBe('Tax rate in percent');
      expect(rateInput().getAttribute('inputmode')).toBe('decimal');
      expect(page().querySelector('.suffix')?.textContent).toBe('%');
      expect(nameInput().getAttribute('maxlength')).toBe('30');
    });
  });

  describe('the rate field', () => {
    beforeEach(() => open());

    it('ignores a change that breaks the rule', async () => {
      await type(rateInput(), '8.5755');
      expect(rateInput().value).toBe('8.5');

      await type(rateInput(), '8,5');
      expect(rateInput().value).toBe('8.5');

      await type(rateInput(), '101');
      expect(rateInput().value).toBe('8.5');
    });

    it('shows the rate without extra zeros when it loses focus', async () => {
      await type(rateInput(), '08.500');
      await blur(rateInput());

      expect(rateInput().value).toBe('8.5');
    });

    it('turns ".5" into "0.5" when it loses focus', async () => {
      await type(rateInput(), '.5');
      await blur(rateInput());

      expect(rateInput().value).toBe('0.5');
    });
  });

  describe('0%', () => {
    beforeEach(() => open());

    it('empties and disables the name, and brings the typed name back above 0', async () => {
      await type(nameInput(), 'City tax');
      await type(rateInput(), '0');

      expect(nameInput().value).toBe('');
      expect(nameInput().disabled).toBe(true);

      await type(rateInput(), '0.5');

      expect(nameInput().disabled).toBe(false);
      expect(nameInput().value).toBe('City tax');
    });

    it('saves at 0% without the name', async () => {
      await type(rateInput(), '0');
      await save();

      expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
        taxName: undefined,
        taxRate: 0,
        timeZoneId: 'America/Chicago',
        version: 3,
      });
    });
  });

  describe('client rules', () => {
    beforeEach(() => open(profileWith({ taxName: undefined, taxRate: 0 })));

    it('shows no error before the first Save', async () => {
      await type(rateInput(), '8');

      expect(errorTexts()).toEqual([]);
    });

    it('asks for a name above 0 on Save, sends nothing and focuses the name', async () => {
      await type(rateInput(), '8');
      await save();

      expect(errorTexts()).toEqual(['Add a tax name.']);
      expect(updateTaxAndTimeZone).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(nameInput());
      expect(nameInput().getAttribute('aria-invalid')).toBe('true');
      expect(nameInput().getAttribute('aria-describedby')).toBe('tax-name-error');
    });

    it('asks for a rate on Save when it is empty, and focuses the rate', async () => {
      await type(rateInput(), '');
      await save();

      expect(errorTexts()).toEqual(['Add a tax rate.']);
      expect(updateTaxAndTimeZone).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(rateInput());
    });

    it('follows the typing after the first Save', async () => {
      await type(rateInput(), '8');
      await save();
      await type(nameInput(), 'Tax 1');

      expect(errorTexts()).toEqual(["Use only letters, spaces and - . , ' & / ( )."]);

      await type(nameInput(), 'Tax');

      expect(errorTexts()).toEqual([]);
    });

    it('drops the name error when the rate goes back to 0', async () => {
      await type(rateInput(), '8');
      await save();
      await type(rateInput(), '0');

      expect(errorTexts()).toEqual([]);
    });
  });

  describe('saving', () => {
    beforeEach(() => open());

    it('sends the typed values with the version, shows "Saved." and the answer', async () => {
      await type(nameInput(), '  City tax ');
      await type(rateInput(), '8.875');
      await type(zoneSelect(), 'America/Phoenix');
      await save();

      expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
        taxName: 'City tax',
        taxRate: 8.875,
        timeZoneId: 'America/Phoenix',
        version: 3,
      });
      expect(saveButton().getAttribute('aria-busy')).toBe('true');

      await answer(
        profileWith({
          taxName: 'City tax',
          taxRate: 8.875,
          timeZoneId: 'America/Phoenix',
          version: 4,
        }),
      );

      expect(root().querySelector('app-toast-outlet')?.textContent).toContain('Saved.');
      expect(nameInput().value).toBe('City tax');
      expect(rateInput().value).toBe('8.875');
      expect(saveButton().getAttribute('aria-busy')).toBeNull();
    });

    it('sends the next save with the new version', async () => {
      await save();
      await answer(profileWith({ version: 4 }));
      await save();

      expect(updateTaxAndTimeZone).toHaveBeenLastCalledWith(
        PROVIDER_ID,
        expect.objectContaining({ version: 4 }),
      );
    });

    it('shows the server errors under their fields and focuses the first', async () => {
      await save();
      response.error(
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'taxRate', code: ApiProblemDetailsCode.Profile_tax_rate_invalid },
          { field: 'timeZoneId', code: ApiProblemDetailsCode.Profile_time_zone_invalid },
        ]),
      );
      await settle();

      expect(errorTexts()).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_rate_invalid],
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_time_zone_invalid],
      ]);
      expect(document.activeElement).toBe(rateInput());
    });
  });

  describe('the draft kept on Back', () => {
    it('keeps the typed values after leaving and shows them on the next open, with the old version', async () => {
      await open();
      await type(nameInput(), 'City tax');
      await type(rateInput(), '7');
      await harness.navigateByUrl('/more');
      stored = profileWith({ version: 5 });
      await harness.navigateByUrl(URL);
      await harness.fixture.whenStable();

      expect(nameInput().value).toBe('City tax');
      expect(rateInput().value).toBe('7');

      await save();
      expect(updateTaxAndTimeZone).toHaveBeenCalledWith(
        PROVIDER_ID,
        expect.objectContaining({ taxName: 'City tax', taxRate: 7, version: 3 }),
      );
    });

    it('keeps nothing when the values are the saved ones', async () => {
      await open();
      await type(rateInput(), '7');
      await type(rateInput(), '8.5');
      await harness.navigateByUrl('/more');
      stored = profileWith({ taxRate: 9, version: 5 });
      await harness.navigateByUrl(URL);
      await harness.fixture.whenStable();

      expect(rateInput().value).toBe('9');
    });

    it('drops the draft after a successful save', async () => {
      await open();
      await type(rateInput(), '7');
      await save();
      await answer(profileWith({ taxRate: 7, version: 4 }));
      await harness.navigateByUrl('/more');
      stored = profileWith({ taxRate: 6, version: 5 });
      await harness.navigateByUrl(URL);
      await harness.fixture.whenStable();

      expect(rateInput().value).toBe('6');
    });
  });
});
