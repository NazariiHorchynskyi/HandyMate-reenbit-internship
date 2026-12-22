import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  AuthSessionResponse,
  MeClient,
  MeResponse,
  ProviderProfileResponse,
  ProvidersClient,
  SwaggerException,
  UpdateTaxAndTimeZoneRequest,
} from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../auth/auth.service';
import { CurrentUserService } from '../../../auth/current-user.service';
import {
  DEFAULTED_TIME_ZONE_MESSAGE,
  DefaultTimeZoneNoticeService,
} from '../../../shared/time/default-time-zone-notice.service';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { TaxAndTimeZoneService } from '../tax-and-time-zone.service';
import { COULD_NOT_LOAD_MESSAGE, TaxAndTimeZonePage } from './tax-and-time-zone-page';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = {
  email: 'frank@x.com',
  emailVerified: true,
  providerId: PROVIDER_ID,
  timeZoneId: 'America/Chicago',
};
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
  /** What the next `GET` answers instead of the stored profile, once. */
  let nextGet: (() => Observable<ProviderProfileResponse>) | null;
  let response: Subject<ProviderProfileResponse>;

  async function open(profile: ProviderProfileResponse = profileWith()): Promise<void> {
    stored = profile;
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(URL);
    await harness.fixture.whenStable();
  }

  beforeEach(() => {
    nextGet = null;
    getProvider = vi.fn(() => {
      const reply = nextGet?.() ?? of(stored);
      nextGet = null;
      return reply;
    });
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

  function banners(): HTMLElement[] {
    return [...page().querySelectorAll<HTMLElement>('app-banner')];
  }

  function bannerAction(banner: HTMLElement): HTMLButtonElement | null {
    return banner.querySelector<HTMLButtonElement>('button.action');
  }

  async function fail(error: unknown): Promise<void> {
    response.error(error);
    await settle();
  }

  async function answer(profile: ProviderProfileResponse): Promise<void> {
    response.next(profile);
    response.complete();
    await settle();
  }

  describe('opening', () => {
    it('has the title "Tax & Time zone" in the header and the browser tab, with ‹ More', async () => {
      await open();

      expect(TestBed.inject(Title).getTitle()).toBe('Tax & Time zone');
      expect(root().querySelector('app-screen-header h1')?.textContent?.trim()).toBe(
        'Tax & Time zone',
      );
      expect(root().querySelector('app-screen-header [aria-label="Back to More"]')).not.toBeNull();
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
      // No `maxlength`: a longer name is kept and shows "too long" instead of being cut (bug #197).
      expect(nameInput().hasAttribute('maxlength')).toBe(false);
      // "e.g." so a grey placeholder is not read as a typed name (manual check, 2026-11-13).
      expect(nameInput().getAttribute('placeholder')).toBe('e.g. Sales tax');
    });
  });

  describe('the rate field', () => {
    beforeEach(() => open());

    it('ignores a change that breaks the rule', async () => {
      await type(rateInput(), '8.5755');
      expect(rateInput().value).toBe('8.5');

      await type(rateInput(), '8.,');
      expect(rateInput().value).toBe('8.5');

      await type(rateInput(), '101');
      expect(rateInput().value).toBe('8.5');
    });

    it('takes a decimal comma as the decimal point', async () => {
      await type(rateInput(), '8,25');

      expect(rateInput().value).toBe('8.25');
    });

    it('sends a rate typed with a decimal comma as a number with the point', async () => {
      await type(rateInput(), '8,25');
      await save();

      expect(updateTaxAndTimeZone).toHaveBeenCalledWith(
        PROVIDER_ID,
        expect.objectContaining({ taxRate: 8.25 }),
      );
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

    it('says why the name is disabled at 0%, linked from the field, and drops the reason above 0', async () => {
      await type(rateInput(), '0');

      const hint = page().querySelector<HTMLElement>('#tax-name-hint');
      expect(hint?.textContent?.trim()).toBe('Tax name is unavailable when the tax rate is 0%.');
      expect(hint?.classList).toContain('hint');
      expect(nameInput().getAttribute('aria-describedby')).toBe('tax-name-hint');

      await type(rateInput(), '0.5');

      expect(page().querySelector('#tax-name-hint')).toBeNull();
      expect(nameInput().disabled).toBe(false);
      expect(nameInput().getAttribute('aria-describedby')).toBeNull();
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

  describe('a name over 30 characters (bug #197)', () => {
    const NAME_30 = 'Metropolitan Transit Sales Tax';
    const NAME_31 = `${NAME_30}e`;
    const TOO_LONG = 'This is too long. Please shorten it.';

    beforeEach(() => open());

    async function paste(input: HTMLInputElement, text: string): Promise<void> {
      input.value = text;
      input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', data: text }));
      await harness.fixture.whenStable();
    }

    it('keeps the 31st character and, after Save, says it is too long, sends nothing and focuses the name', async () => {
      expect(NAME_30).toHaveLength(30);
      await type(nameInput(), NAME_31);

      expect(nameInput().value).toBe(NAME_31);
      expect(errorTexts()).toEqual([]);

      await save();

      expect(nameInput().value).toBe(NAME_31);
      expect(errorTexts()).toEqual([TOO_LONG]);
      expect(updateTaxAndTimeZone).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(nameInput());
      expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    });

    it('keeps a 40-character paste whole', async () => {
      const pasted = 'Metropolitan Transit District Sales Tax.';
      expect(pasted).toHaveLength(40);

      await paste(nameInput(), pasted);
      await save();

      expect(nameInput().value).toBe(pasted);
      expect(errorTexts()).toEqual([TOO_LONG]);
      expect(updateTaxAndTimeZone).not.toHaveBeenCalled();
    });

    it('saves a 30-character name', async () => {
      await type(nameInput(), NAME_30);
      await save();

      expect(errorTexts()).toEqual([]);
      expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(
        PROVIDER_ID,
        expect.objectContaining({ taxName: NAME_30 }),
      );
    });

    it('drops the error when the name is shortened to 30, then saves', async () => {
      await type(nameInput(), NAME_31);
      await save();
      expect(errorTexts()).toEqual([TOO_LONG]);

      await type(nameInput(), NAME_30);

      expect(errorTexts()).toEqual([]);

      await save();

      expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(
        PROVIDER_ID,
        expect.objectContaining({ taxName: NAME_30 }),
      );
    });

    it('gives no error at 0% and saves without the name', async () => {
      await type(nameInput(), NAME_31);
      await type(rateInput(), '0');
      await save();

      expect(errorTexts()).toEqual([]);
      expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(
        PROVIDER_ID,
        expect.objectContaining({ taxName: undefined, taxRate: 0 }),
      );
    });
  });

  describe('the name typed after an error, hidden at 0% and shown again (regression, manual check 2026-11-13)', () => {
    beforeEach(() =>
      open(profileWith({ taxName: undefined, taxRate: 0, timeZoneId: 'Europe/Kiev' })),
    );

    /** Focus moves to `element`: the browser blurs the field that had it. */
    async function focus(element: HTMLElement): Promise<void> {
      element.focus();
      await harness.fixture.whenStable();
    }

    /** Typing at the end of the field, one key at a time. */
    async function keys(input: HTMLInputElement, text: string): Promise<void> {
      await focus(input);
      for (const key of text) {
        input.value += key;
        input.setSelectionRange(input.value.length, input.value.length);
        input.dispatchEvent(new Event('input'));
        await harness.fixture.whenStable();
      }
    }

    /** Select all, then type: the first key replaces the text. */
    async function retype(input: HTMLInputElement, text: string): Promise<void> {
      await focus(input);
      input.value = '';
      await keys(input, text);
    }

    async function backspace(input: HTMLInputElement): Promise<void> {
      await focus(input);
      input.value = input.value.slice(0, -1);
      input.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    }

    async function clickSave(): Promise<void> {
      await focus(saveButton());
      saveButton().click();
      await harness.fixture.whenStable();
    }

    it('saves the name that is on screen', async () => {
      // As in the browser: focus moves between the fields, every key is its own `input` event, and Save takes the
      // focus before its click.
      await retype(rateInput(), '8.8755'); // the last 5 is ignored: stays 8.875
      expect(rateInput().value).toBe('8.875');
      await clickSave();
      expect(errorTexts()).toEqual(['Add a tax name.']);

      await keys(nameInput(), 'Sales tax 2');
      expect(errorTexts()).toEqual(["Use only letters, spaces and - . , ' & / ( )."]);
      await backspace(nameInput());
      expect(errorTexts()).toEqual([]);

      await retype(rateInput(), '0');
      expect(nameInput().disabled).toBe(true);
      await retype(rateInput(), '8.875');
      expect(nameInput().value).toBe('Sales tax ');

      await clickSave();

      expect(errorTexts()).toEqual([]);
      expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
        taxName: 'Sales tax',
        taxRate: 8.875,
        timeZoneId: 'America/New_York',
        version: 3,
      });
      await answer(profileWith({ taxName: 'Sales tax', taxRate: 8.875, version: 4 }));

      expect(root().querySelector('app-toast-outlet')?.textContent).toContain('Saved.');
      expect(banners()).toEqual([]);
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

  describe('when the profile fails to load', () => {
    it('shows "Couldn\'t load" with Try again and no form, then loads on Try again', async () => {
      nextGet = () => throwError(() => new SwaggerException('', 0, '', {}, null));
      await open();

      const error = page().querySelector('app-load-error');
      expect(error?.textContent).toContain("Couldn't load.");
      expect(error?.textContent).toContain('Check your signal and try again.');
      expect(banners()).toEqual([]);
      expect(COULD_NOT_LOAD_MESSAGE).toBe("Couldn't load. Check your signal and try again.");
      expect(page().querySelector('form')).toBeNull();

      error!.querySelector<HTMLButtonElement>('button')!.click();
      await settle();

      expect(getProvider).toHaveBeenCalledTimes(2);
      expect(rateInput().value).toBe('8.5');
    });

    it('keeps the draft while the profile fails, and shows it once it loads', async () => {
      await open();
      await type(rateInput(), '7');
      await harness.navigateByUrl('/more');
      nextGet = () => throwError(() => new SwaggerException('', 500, '', {}, null));
      await harness.navigateByUrl(URL);
      await settle();
      expect(page().querySelector('form')).toBeNull();

      await harness.navigateByUrl('/more');
      await harness.navigateByUrl(URL);
      await settle();

      expect(rateInput().value).toBe('7');
    });
  });

  describe('Eastern stored by default at sign-up (BUG-040)', () => {
    it('shows the info banner until a save, also when Eastern is kept', async () => {
      TestBed.inject(DefaultTimeZoneNoticeService).signedUp('Europe/Kyiv');
      await open(profileWith({ timeZoneId: 'America/New_York' }));

      expect(zoneSelect().value).toBe('America/New_York');
      expect(banners().map((b) => b.textContent?.trim())).toEqual([DEFAULTED_TIME_ZONE_MESSAGE]);

      await type(rateInput(), '7');
      await save();
      await answer(profileWith({ timeZoneId: 'America/New_York', version: 4 }));

      expect(banners()).toEqual([]);
    });

    it('shows no banner for a Provider who chose Eastern', async () => {
      await open(profileWith({ timeZoneId: 'America/New_York' }));
      expect(banners()).toEqual([]);
    });

    it('shows no banner when another zone was saved on another device', async () => {
      TestBed.inject(DefaultTimeZoneNoticeService).signedUp('Europe/Kyiv');
      await open(profileWith({ timeZoneId: 'America/Denver' }));

      expect(zoneSelect().value).toBe('America/Denver');
      expect(banners()).toEqual([]);
    });
  });

  describe('a stored zone outside the list', () => {
    it('selects Eastern and shows the info banner until a save', async () => {
      await open(profileWith({ timeZoneId: 'Europe/Kyiv' }));

      expect(zoneSelect().value).toBe('America/New_York');
      expect(banners().map((b) => b.textContent?.trim())).toEqual([DEFAULTED_TIME_ZONE_MESSAGE]);
      expect(banners()[0].className).toBe('banner-info');
      expect(bannerAction(banners()[0])).toBeNull();
      expect(DEFAULTED_TIME_ZONE_MESSAGE).toBe(
        'Eastern Time is set by default. Please select the correct Time zone in Settings.',
      );

      await type(zoneSelect(), 'America/Chicago');
      await save();
      expect(updateTaxAndTimeZone).toHaveBeenCalledWith(
        PROVIDER_ID,
        expect.objectContaining({ timeZoneId: 'America/Chicago' }),
      );
      await answer(profileWith({ timeZoneId: 'America/Chicago', version: 4 }));

      expect(banners()).toEqual([]);
    });

    it('shows no banner for a US alias', async () => {
      await open(profileWith({ timeZoneId: 'America/Boise' }));

      expect(banners()).toEqual([]);
    });

    it('keeps the banner with a kept draft', async () => {
      await open(profileWith({ timeZoneId: 'Europe/Kyiv' }));
      await type(rateInput(), '7');
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl(URL);
      await settle();

      expect(rateInput().value).toBe('7');
      expect(banners().map((b) => b.textContent?.trim())).toEqual([DEFAULTED_TIME_ZONE_MESSAGE]);
    });
  });

  describe('a failed save', () => {
    beforeEach(() => open());

    it('shows "Couldn\'t save" with Try again, keeps the values and focuses the banner', async () => {
      await type(rateInput(), '7');
      await save();
      await fail(new SwaggerException('', 0, '', {}, null));

      const [banner] = banners();
      expect(banner.className).toBe('banner-danger');
      expect(banner.getAttribute('role')).toBe('alert');
      expect(banner.textContent).toContain(
        "Couldn't save. Check your signal and try again. Nothing you typed is lost.",
      );
      expect(bannerAction(banner)?.textContent?.trim()).toBe('Try again');
      expect(document.activeElement).toBe(banner);
      expect(rateInput().value).toBe('7');
    });

    it('sends the same values again on Try again and shows "Saved."', async () => {
      await type(rateInput(), '7');
      await save();
      await fail(problem(500, ApiProblemDetailsCode.Server_unexpected));

      bannerAction(banners()[0])!.click();
      await harness.fixture.whenStable();

      expect(updateTaxAndTimeZone).toHaveBeenCalledTimes(2);
      expect(updateTaxAndTimeZone.mock.calls[1]).toEqual(updateTaxAndTimeZone.mock.calls[0]);
      await answer(profileWith({ taxRate: 7, version: 4 }));

      expect(banners()).toEqual([]);
      expect(root().querySelector('app-toast-outlet')?.textContent).toContain('Saved.');
    });

    it('shows the rate limit text with Try again for 429', async () => {
      await save();
      await fail(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded));

      expect(banners()[0].textContent).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded],
      );
      expect(bannerAction(banners()[0])?.textContent?.trim()).toBe('Try again');
    });

    it('shows the text of another code with no action', async () => {
      await save();
      await fail(problem(404, ApiProblemDetailsCode.Resource_not_found));

      expect(banners()[0].textContent).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Resource_not_found],
      );
      expect(bannerAction(banners()[0])).toBeNull();
    });

    it('replaces the banner instead of stacking, and clears it on the next Save', async () => {
      await save();
      await fail(new SwaggerException('', 0, '', {}, null));
      await save();
      await fail(problem(429, ApiProblemDetailsCode.Rate_limit_exceeded));

      expect(banners()).toHaveLength(1);

      await save();

      expect(banners()).toEqual([]);
    });
  });

  describe('changed on another device (409)', () => {
    beforeEach(async () => {
      await open();
      await type(nameInput(), 'City tax');
      await save();
      await fail(problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere));
    });

    it('shows the warning with Reload, keeps the typed values and focuses the banner', () => {
      const [banner] = banners();
      expect(banner.className).toBe('banner-warning');
      expect(banner.textContent).toContain(
        'This was changed on another device. Reload to see the latest.',
      );
      expect(bannerAction(banner)?.textContent?.trim()).toBe('Reload');
      expect(document.activeElement).toBe(banner);
      expect(nameInput().value).toBe('City tax');
    });

    it('loads the latest values on Reload and saves with their version', async () => {
      stored = profileWith({ taxName: 'State tax', taxRate: 6.25, version: 9 });
      bannerAction(banners()[0])!.click();
      await settle();

      expect(getProvider).toHaveBeenCalledTimes(2);
      expect(banners()).toEqual([]);
      expect(nameInput().value).toBe('State tax');
      expect(rateInput().value).toBe('6.25');

      await save();
      expect(updateTaxAndTimeZone).toHaveBeenLastCalledWith(
        PROVIDER_ID,
        expect.objectContaining({ taxName: 'State tax', taxRate: 6.25, version: 9 }),
      );
    });

    it('keeps the banner busy while Reload reads', async () => {
      const latest = new Subject<ProviderProfileResponse>();
      nextGet = () => latest;
      bannerAction(banners()[0])!.click();
      await harness.fixture.whenStable();

      expect(bannerAction(banners()[0])?.getAttribute('aria-busy')).toBe('true');

      latest.next(profileWith({ version: 9 }));
      latest.complete();
      await settle();

      expect(banners()).toEqual([]);
    });

    it('says when Reload fails, with Reload again', async () => {
      nextGet = () => throwError(() => new SwaggerException('', 0, '', {}, null));
      bannerAction(banners()[0])!.click();
      await settle();

      const [banner] = banners();
      expect(banner.className).toBe('banner-danger');
      expect(banner.textContent).toContain(COULD_NOT_LOAD_MESSAGE);
      expect(bannerAction(banner)?.textContent?.trim()).toBe('Reload');
      expect(nameInput().value).toBe('City tax');
    });

    it('drops the kept draft on Reload', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl(URL);
      await settle();
      expect(nameInput().value).toBe('City tax');

      await save();
      await fail(problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere));
      stored = profileWith({ taxName: 'State tax', version: 9 });
      bannerAction(banners()[0])!.click();
      await settle();
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl(URL);
      await settle();

      expect(nameInput().value).toBe('State tax');
    });
  });
});

/** The page alone, with fake timers: a request on its way keeps the app unstable on purpose (as on the Jobs page). */
describe('TaxAndTimeZonePage loading', () => {
  let fixture: ComponentFixture<TaxAndTimeZonePage>;
  let profile: Subject<ProviderProfileResponse>;

  beforeEach(() => {
    vi.useFakeTimers();
    profile = new Subject<ProviderProfileResponse>();
    TestBed.configureTestingModule({
      providers: [
        // Stubs and the real services the shell provides around the page.
        {
          provide: CurrentUserService,
          useValue: { user: signal(ME), loaded: signal(true), reload: () => Promise.resolve() },
        },
        { provide: ProvidersClient, useValue: { getProvider: () => profile } },
        TaxAndTimeZoneService,
        ToastService,
      ],
    });
    fixture = TestBed.createComponent(TaxAndTimeZonePage);
  });

  afterEach(() => vi.useRealTimers());

  async function render(ms = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  function host(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('shows nothing for 300 ms, then the skeleton of the two cards, and no Save', async () => {
    await render(SKELETON_DELAY_MS - 1);

    expect(host().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
    expect(host().querySelector('app-skeleton')).toBeNull();
    expect(host().querySelector('form')).toBeNull();

    await render(1);

    expect(host().querySelectorAll('.card').length).toBe(2);
    expect(host().querySelectorAll('app-skeleton').length).toBe(8);
    expect(host().querySelector('button[type="submit"]')).toBeNull();

    profile.next(profileWith());
    profile.complete();
    await render();

    expect(host().querySelector('app-skeleton')).toBeNull();
    expect(host().querySelector<HTMLInputElement>('#tax-rate')?.value).toBe('8.5');
  });
});
