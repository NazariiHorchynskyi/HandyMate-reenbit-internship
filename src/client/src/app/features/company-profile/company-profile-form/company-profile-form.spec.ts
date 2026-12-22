import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  ProviderProfileResponse,
  ProvidersClient,
  SwaggerException,
  UpdateProfileRequest,
} from '../../../api/generated/api-client';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CompanyProfileDraftService } from '../company-profile-draft.service';
import { CompanyProfileForm, SAVED_MESSAGE } from './company-profile-form';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

function profile(overrides: Partial<ProviderProfileResponse> = {}): ProviderProfileResponse {
  return {
    id: PROVIDER_ID,
    timeZoneId: 'America/Chicago',
    trialStartedAt: '2026-11-11T12:00:00Z',
    businessName: "Frank's Heating & Air",
    phones: ['5125550147'],
    address: '1208 Oak St, Austin, TX 78704',
    email: 'frank@franksheating.com',
    version: 4,
    readyToSend: true,
    taxName: undefined,
    taxRate: 0,
    logoUrl: undefined,
    ...overrides,
  };
}

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('CompanyProfileForm', () => {
  let fixture: ComponentFixture<CompanyProfileForm>;
  let updateProvider: Mock<
    (id: string, body: UpdateProfileRequest) => Observable<ProviderProfileResponse>
  >;
  let uploadProviderLogo: Mock<
    (id: string, logo: { data: File; fileName: string }) => Observable<ProviderProfileResponse>
  >;
  let removeProviderLogo: Mock<(id: string) => Observable<ProviderProfileResponse>>;
  let getProvider: Mock<(id: string) => Observable<ProviderProfileResponse>>;
  let scrollIntoView: Mock<(options?: ScrollIntoViewOptions) => void>;
  let drafts: CompanyProfileDraftService;
  let toast: ToastService;

  beforeEach(() => {
    // Spec files can share one localStorage, and these tests check that the form puts nothing in it.
    localStorage.clear();
    updateProvider = vi.fn();
    uploadProviderLogo = vi.fn();
    removeProviderLogo = vi.fn();
    // The read after a 409 fails unless a test says otherwise.
    getProvider = vi.fn(() => throwError(() => new SwaggerException('Network', 0, '', {}, null)));
    // jsdom has none of these: the logo goes through a mocked decode and canvas, the preview scroll is a spy.
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    URL.createObjectURL = vi.fn(() => 'blob:staged-logo');
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() => Promise.resolve({ width: 100, height: 100, close: vi.fn() })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      callback: BlobCallback,
      type?: string,
    ) {
      callback(new Blob([new Uint8Array(50)], { type }));
    });

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ProvidersClient,
          useValue: { updateProvider, uploadProviderLogo, removeProviderLogo, getProvider },
        },
        // As the shell provides them.
        CompanyProfileDraftService,
        ToastService,
      ],
    });
    drafts = TestBed.inject(CompanyProfileDraftService);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  function create(initial: ProviderProfileResponse = profile()): void {
    fixture = TestBed.createComponent(CompanyProfileForm);
    fixture.componentRef.setInput('profile', initial);
    fixture.detectChanges();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function input(id: string): HTMLInputElement {
    return query<HTMLInputElement>(`#company-profile-${id}`)!;
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  function errorText(id: string): string | undefined {
    return query(`#company-profile-${id}-error`)?.textContent?.trim();
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function type(field: HTMLInputElement, value: string): Promise<void> {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  async function save(): Promise<void> {
    button('Save')!.click();
    await settle();
  }

  async function chooseLogo(file: File): Promise<void> {
    const picker = query<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(picker, 'files', { configurable: true, value: [file] });
    picker.dispatchEvent(new Event('change'));
    // The decode and the canvas are promises.
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  }

  function png(): File {
    return new File([new Uint8Array(20)], 'logo.png', { type: 'image/png' });
  }

  describe('the fields', () => {
    beforeEach(() => create());

    it('shows the profile: the phone formatted, the email filled in, no preview', () => {
      expect(input('business-name').value).toBe("Frank's Heating & Air");
      expect(input('phone-1').value).toBe('(512) 555-0147');
      expect(input('address').value).toBe('1208 Oak St, Austin, TX 78704');
      expect(input('email').value).toBe('frank@franksheating.com');
      expect(query('app-document-preview')).toBeNull();
      expect(input('phone-2')).toBeNull();
    });

    it('marks the required fields with a * hidden from screen readers and `required`, and has no "(optional)" text', () => {
      for (const id of ['business-name', 'phone-1']) {
        const label = query(`label[for="company-profile-${id}"]`)!;
        expect(label.querySelector('span[aria-hidden="true"]')?.textContent).toBe('*');
        expect(input(id).required).toBe(true);
      }
      for (const id of ['address', 'email']) {
        expect(query(`label[for="company-profile-${id}"]`)!.textContent).not.toContain('*');
        expect(input(id).required).toBe(false);
      }
      expect(root().textContent).not.toContain('optional');
    });

    it('fills nothing for a profile without address, email or phones', () => {
      fixture.destroy();
      create(
        profile({ businessName: undefined, phones: [], address: undefined, email: undefined }),
      );

      expect(input('business-name').value).toBe('');
      expect(input('phone-1').value).toBe('');
      expect(input('address').value).toBe('');
      expect(input('email').value).toBe('');
    });

    it('has the room for the toast under the last block, always', () => {
      expect(query('.end-space')).not.toBeNull();
      expect(query('.end-space')!.getAttribute('aria-hidden')).toBe('true');
    });

    it('treats the nulls the API sends for a missing logo, address and email as empty', () => {
      fixture.destroy();
      // The generated types say `undefined`, the JSON has `null`.
      const nulls = { logoUrl: null, address: null, email: null, businessName: null };
      create(profile(nulls as unknown as Partial<ProviderProfileResponse>));

      expect(query('button.upload')).not.toBeNull();
      expect(query('.logo-tile')).toBeNull();
      expect(input('address').value).toBe('');
      expect(input('email').value).toBe('');
    });

    it('shows the logo card with Upload logo and the 1 MB hint when there is no logo', () => {
      expect(button('Upload logo')).toBeUndefined();
      const upload = query<HTMLButtonElement>('button.upload')!;
      expect(upload.textContent).toContain('Upload logo');
      expect(upload.textContent).toContain('JPG or PNG, up to 1 MB');
      expect(query('input[type="file"]')!.getAttribute('accept')).toBe('image/jpeg,image/png');
    });
  });

  describe('Save', () => {
    beforeEach(() => create());

    it('sends one PUT with the last version for a changed field, then shows "Saved." and the preview', async () => {
      const saved = profile({ businessName: 'Frank Air', version: 5 });
      updateProvider.mockReturnValue(of(saved));

      await type(input('business-name'), 'Frank Air');
      await save();

      expect(updateProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
        businessName: 'Frank Air',
        phones: ['5125550147'],
        address: '1208 Oak St, Austin, TX 78704',
        email: 'frank@franksheating.com',
        version: 4,
      });
      expect(uploadProviderLogo).not.toHaveBeenCalled();
      expect(toast.toast()?.message).toBe(SAVED_MESSAGE);
      expect(SAVED_MESSAGE).toBe('Saved.');
      expect(query('app-document-preview')!.textContent).toContain('Frank Air');
    });

    it('scrolls the preview into view after the first save, only', async () => {
      updateProvider.mockReturnValueOnce(of(profile({ businessName: 'A', version: 5 })));
      updateProvider.mockReturnValueOnce(of(profile({ businessName: 'B', version: 6 })));

      await type(input('business-name'), 'A');
      await save();

      expect(scrollIntoView).toHaveBeenCalledOnce();
      expect(scrollIntoView.mock.contexts[0]).toBe(query('app-document-preview'));

      await type(input('business-name'), 'B');
      await save();
      expect(scrollIntoView).toHaveBeenCalledOnce();
      expect(query('app-document-preview')!.textContent).toContain('B');
    });

    it('with nothing changed sends nothing and still shows "Saved." and the preview', async () => {
      await save();

      expect(updateProvider).not.toHaveBeenCalled();
      expect(uploadProviderLogo).not.toHaveBeenCalled();
      expect(removeProviderLogo).not.toHaveBeenCalled();
      expect(toast.toast()?.message).toBe('Saved.');
      expect(query('app-document-preview')).not.toBeNull();
    });

    it('does not count a differently typed phone, or spaces, as a change', async () => {
      await type(input('phone-1'), '512.555.0147');
      await type(input('business-name'), "  Frank's Heating & Air ");
      await save();

      expect(updateProvider).not.toHaveBeenCalled();
      expect(toast.toast()?.message).toBe('Saved.');
    });

    it('does not count a curly apostrophe or more spaces in the business name as a change', async () => {
      await type(input('business-name'), '  Frank’s   Heating & Air ');
      await save();

      expect(updateProvider).not.toHaveBeenCalled();
      expect(input('business-name').value).toBe("Frank's Heating & Air");
    });

    it('sends the cleaned business name', async () => {
      updateProvider.mockReturnValue(of(profile({ version: 5 })));

      await type(input('business-name'), ' Joe’s   Plumbing — Austin ');
      await save();

      expect(updateProvider.mock.calls[0][1].businessName).toBe("Joe's Plumbing - Austin");
    });

    it('clears the email by sending it empty', async () => {
      updateProvider.mockReturnValue(of(profile({ email: undefined, version: 5 })));

      await type(input('email'), '  ');
      await save();

      expect(updateProvider.mock.calls[0][1].email).toBeUndefined();
      expect(input('email').value).toBe('');
    });

    it('sends the cleaned address and the digits of two phones', async () => {
      updateProvider.mockReturnValue(of(profile({ version: 5 })));

      await type(input('address'), '  12   Main St,\tFrank’s  ');
      button('Add phone')!.click();
      await settle();
      await type(input('phone-2'), '+1 (737) 555-0100');
      await save();

      expect(updateProvider.mock.calls[0][1]).toMatchObject({
        address: "12 Main St, Frank's",
        phones: ['5125550147', '7375550100'],
      });
    });

    it('takes the saved values into the form: phones formatted, the address as cleaned', async () => {
      updateProvider.mockReturnValue(
        of(profile({ address: '12 Main St', phones: ['5125550147', '7375550100'], version: 5 })),
      );

      await type(input('address'), ' 12  Main St ');
      await save();

      expect(input('address').value).toBe('12 Main St');
      expect(input('phone-1').value).toBe('(512) 555-0147');
    });
  });

  describe('errors', () => {
    beforeEach(() => create());

    it('shows none before the first Save, then shows them and follows the typing', async () => {
      await type(input('business-name'), '');
      expect(errorText('business-name')).toBeUndefined();

      await save();

      expect(updateProvider).not.toHaveBeenCalled();
      expect(errorText('business-name')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_business_name_required],
      );
      expect(input('business-name').getAttribute('aria-invalid')).toBe('true');
      expect(input('business-name').getAttribute('aria-describedby')).toBe(
        'company-profile-business-name-error',
      );

      await type(input('business-name'), 'Frank');
      expect(errorText('business-name')).toBeUndefined();
      expect(input('business-name').getAttribute('aria-invalid')).toBeNull();
    });

    it('moves the focus to the first field with an error', async () => {
      await type(input('phone-1'), '555');
      await type(input('email'), 'abc');
      await save();

      expect(document.activeElement).toBe(input('phone-1'));
      expect(errorText('phone-1')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
      );
      expect(errorText('email')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_email_invalid]);
    });

    it('refuses a bad address and a bad email after Save, without a request', async () => {
      await type(input('address'), 'Apt @4');
      await type(input('email'), 'abc');
      await save();

      expect(errorText('address')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid],
      );
      expect(document.activeElement).toBe(input('address'));
      expect(errorText('email')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_email_invalid]);
      expect(updateProvider).not.toHaveBeenCalled();
    });

    it('shows two address errors under the field when the address breaks both rules', async () => {
      await type(input('address'), `@${'a'.repeat(100)}`);
      await save();

      const items = [...query('#company-profile-address-error')!.querySelectorAll('li')];
      expect(items.map((item) => item.textContent?.trim())).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid],
      ]);
    });

    it('ignores an empty second phone row and checks a typed one', async () => {
      button('Add phone')!.click();
      await settle();
      expect(document.activeElement).toBe(input('phone-2'));

      updateProvider.mockReturnValue(of(profile({ version: 5 })));
      await save();
      expect(errorText('phone-2')).toBeUndefined();
      expect(updateProvider).not.toHaveBeenCalled();
      expect(toast.toast()?.message).toBe('Saved.');

      // The empty row went away with the save: it was never a phone.
      expect(input('phone-2')).toBeNull();
      button('Add phone')!.click();
      await settle();
      await type(input('phone-2'), '123');
      await save();
      expect(errorText('phone-2')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
      );
    });

    it('shows the server texts under their fields and keeps what was typed', async () => {
      updateProvider.mockReturnValue(
        throwError(() =>
          problem(400, 'validation.failed', [
            { field: 'address', code: 'profile.too_long' },
            { field: 'address', code: 'profile.address_invalid' },
            { field: 'email', code: 'profile.email_invalid' },
          ]),
        ),
      );

      await type(input('address'), '12 Main St');
      await save();

      expect(
        [...query('#company-profile-address-error')!.querySelectorAll('li')].map((i) =>
          i.textContent?.trim(),
        ),
      ).toEqual([
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid],
      ]);
      expect(errorText('email')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_email_invalid]);
      expect(document.activeElement).toBe(input('address'));
      expect(input('address').value).toBe('12 Main St');
      expect(toast.toast()).toBeNull();
    });

    it('puts a server text for the second phone under it', async () => {
      button('Add phone')!.click();
      await settle();
      await type(input('phone-2'), '7375550100');
      updateProvider.mockReturnValue(
        throwError(() =>
          problem(400, 'validation.failed', [
            { field: 'phones[1]', code: 'profile.phone_invalid' },
          ]),
        ),
      );

      await save();

      expect(errorText('phone-2')).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
      );
      expect(document.activeElement).toBe(input('phone-2'));
    });
  });

  describe('the second phone', () => {
    beforeEach(() => create(profile({ phones: ['5125550147', '7375550100'] })));

    it('shows two saved phones, with Remove on the second and no Add phone', () => {
      expect(input('phone-2').value).toBe('(737) 555-0100');
      expect(button('Remove')).toBeDefined();
      expect(button('Remove')!.getAttribute('aria-label')).toBe('Remove second phone');
      expect(button('Add phone')).toBeUndefined();
    });

    it('Remove drops the row, brings back Add phone and is sent as one phone', async () => {
      updateProvider.mockReturnValue(of(profile({ version: 5 })));

      button('Remove')!.click();
      await settle();

      expect(input('phone-2')).toBeNull();
      expect(button('Add phone')).toBeDefined();
      expect(document.activeElement).toBe(button('Add phone'));

      await save();
      expect(updateProvider.mock.calls[0][1].phones).toEqual(['5125550147']);
    });
  });

  describe('the logo', () => {
    it('stages a chosen PNG with a preview and sends it with Save, after the fields', async () => {
      create();
      const afterFields = profile({ businessName: 'Frank Air', version: 5 });
      const afterLogo = profile({
        businessName: 'Frank Air',
        version: 6,
        logoUrl: 'https://blob/logo.png',
      });
      updateProvider.mockReturnValue(of(afterFields));
      uploadProviderLogo.mockReturnValue(of(afterLogo));

      await chooseLogo(png());

      // Staged: the card shows it, nothing is sent yet.
      expect(query<HTMLImageElement>('.logo-image')!.getAttribute('src')).toBe('blob:staged-logo');
      expect(button('Replace logo')).toBeDefined();
      expect(uploadProviderLogo).not.toHaveBeenCalled();

      await type(input('business-name'), 'Frank Air');
      await save();

      expect(updateProvider.mock.calls[0][1].version).toBe(4);
      expect(uploadProviderLogo).toHaveBeenCalledOnce();
      expect(uploadProviderLogo.mock.calls[0][0]).toBe(PROVIDER_ID);
      expect(uploadProviderLogo.mock.calls[0][1].fileName).toBe('logo.png');
      expect(toast.toast()?.message).toBe('Saved.');
      expect(query<HTMLImageElement>('.logo-image')!.getAttribute('src')).toBe(
        'https://blob/logo.png',
      );
    });

    it('logo only: no profile PUT', async () => {
      create();
      uploadProviderLogo.mockReturnValue(
        of(profile({ version: 5, logoUrl: 'https://blob/logo.png' })),
      );

      await chooseLogo(png());
      await save();

      expect(updateProvider).not.toHaveBeenCalled();
      expect(uploadProviderLogo).toHaveBeenCalledOnce();
    });

    it('releases the preview of a staged file when it is removed, and when the form goes away', async () => {
      create();
      await chooseLogo(png());
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();

      button('Remove logo')!.click();
      await settle();
      expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:staged-logo');

      await chooseLogo(png());
      fixture.destroy();
      expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    });

    it.each([
      [
        'a WebP',
        new File([new Uint8Array(5)], 'a.webp', { type: 'image/webp' }),
        ApiProblemDetailsCode.Profile_logo_type_invalid,
      ],
      [
        'a HEIC',
        new File([new Uint8Array(5)], 'a.heic', { type: 'image/heic' }),
        ApiProblemDetailsCode.Profile_logo_type_invalid,
      ],
    ])(
      'refuses %s with its reason under the logo card and stages nothing',
      async (_name, file, code) => {
        create();

        await chooseLogo(file);

        expect(errorText('logo')).toBe(ERROR_MESSAGES[code]);
        expect(query('button.upload')).not.toBeNull();
        await save();
        expect(uploadProviderLogo).not.toHaveBeenCalled();
      },
    );

    it('refuses a picture that is still over 1 MB after the shrink', async () => {
      create();
      vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(function (
        callback: BlobCallback,
        type?: string,
      ) {
        callback(new Blob([new Uint8Array(1024 * 1024 + 1)], { type }));
      });

      await chooseLogo(png());

      expect(errorText('logo')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_too_large]);
      expect(query('button.upload')).not.toBeNull();
    });

    describe('with a saved logo', () => {
      beforeEach(() => create(profile({ logoUrl: 'https://blob/saved.png' })));

      it('shows it with Replace logo and Remove logo', () => {
        expect(query<HTMLImageElement>('.logo-image')!.getAttribute('src')).toBe(
          'https://blob/saved.png',
        );
        expect(button('Replace logo')).toBeDefined();
        expect(button('Remove logo')).toBeDefined();
        expect(query('button.upload')).toBeNull();
      });

      it('falls back to the initials when the link does not open', async () => {
        query('.logo-image')!.dispatchEvent(new Event('error'));
        await settle();

        expect(query('.logo-image')).toBeNull();
        expect(query('.initials')!.textContent).toBe('FH');
      });

      it('stages the removal, shows Upload logo, and sends DELETE with Save', async () => {
        removeProviderLogo.mockReturnValue(of(profile({ version: 5 })));

        button('Remove logo')!.click();
        await settle();

        expect(query('button.upload')).not.toBeNull();
        expect(removeProviderLogo).not.toHaveBeenCalled();

        await save();

        expect(removeProviderLogo).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
        expect(updateProvider).not.toHaveBeenCalled();
        expect(query('button.upload')).not.toBeNull();
      });

      it('Remove logo after choosing a replacement stages the removal', async () => {
        await chooseLogo(png());
        button('Remove logo')!.click();
        await settle();

        removeProviderLogo.mockReturnValue(of(profile({ version: 5 })));
        await save();

        expect(removeProviderLogo).toHaveBeenCalledOnce();
        expect(uploadProviderLogo).not.toHaveBeenCalled();
      });
    });

    it('Remove logo drops a staged file when no logo is saved', async () => {
      create();
      await chooseLogo(png());

      button('Remove logo')!.click();
      await settle();

      expect(query('button.upload')).not.toBeNull();
      await save();
      expect(uploadProviderLogo).not.toHaveBeenCalled();
      expect(removeProviderLogo).not.toHaveBeenCalled();
    });

    it('shows the too-many-uploads text (429) under the logo card, and keeps the logo staged', async () => {
      create();
      uploadProviderLogo.mockReturnValue(throwError(() => problem(429, 'rate_limit.exceeded')));

      await chooseLogo(png());
      await save();

      expect(errorText('logo')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded]);
      expect(query('app-banner')).toBeNull();
      expect(query('.logo-image')).not.toBeNull();
    });

    it('shows a server logo error under the logo card', async () => {
      create();
      uploadProviderLogo.mockReturnValue(
        throwError(() =>
          problem(400, 'validation.failed', [{ field: 'logo', code: 'profile.logo_too_large' }]),
        ),
      );

      await chooseLogo(png());
      await save();

      expect(errorText('logo')).toBe(ERROR_MESSAGES[ApiProblemDetailsCode.Profile_logo_too_large]);
    });
  });

  describe('a failed save', () => {
    beforeEach(() => create());

    it('shows the danger banner on a network failure, keeps everything typed, and Try again sends it again', async () => {
      updateProvider.mockReturnValueOnce(
        throwError(() => new SwaggerException('Network', 0, '', {}, null)),
      );
      await type(input('business-name'), 'Frank Air');
      await save();

      const banner = query<HTMLElement>('app-banner.banner-danger')!;
      expect(banner.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(SAVE_NETWORK_ERROR_MESSAGE).toBe(
        "Couldn't save. Check your signal and try again. Nothing you typed is lost.",
      );
      expect(banner.querySelector('button')!.textContent?.trim()).toBe('Try again');
      expect(document.activeElement).toBe(banner);
      expect(input('business-name').value).toBe('Frank Air');
      expect(toast.toast()).toBeNull();
      expect(query('app-document-preview')).toBeNull();

      updateProvider.mockReturnValueOnce(of(profile({ businessName: 'Frank Air', version: 5 })));
      banner.querySelector('button')!.click();
      await settle();

      expect(updateProvider).toHaveBeenCalledTimes(2);
      expect(updateProvider.mock.calls[1][1]).toMatchObject({
        businessName: 'Frank Air',
        version: 4,
      });
      expect(query('app-banner')).toBeNull();
      expect(toast.toast()?.message).toBe('Saved.');
    });

    it('shows the same banner on a server error, keeps everything typed, and Try again sends it again', async () => {
      updateProvider.mockReturnValueOnce(throwError(() => problem(500, 'server.unexpected')));
      await type(input('business-name'), 'Frank Air');
      await save();

      const banner = query<HTMLElement>('app-banner.banner-danger')!;
      expect(banner.textContent).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(banner.textContent).not.toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Server_unexpected],
      );
      expect(banner.querySelector('button')!.textContent?.trim()).toBe('Try again');
      expect(input('business-name').value).toBe('Frank Air');
      expect(toast.toast()).toBeNull();

      updateProvider.mockReturnValueOnce(of(profile({ businessName: 'Frank Air', version: 5 })));
      banner.querySelector('button')!.click();
      await settle();

      expect(updateProvider).toHaveBeenCalledTimes(2);
      expect(updateProvider.mock.calls[1][1]).toMatchObject({
        businessName: 'Frank Air',
        version: 4,
      });
      expect(query('app-banner')).toBeNull();
      expect(toast.toast()?.message).toBe('Saved.');
    });

    it('shows the text of the code in the banner for a failure that is not a network or server error', async () => {
      updateProvider.mockReturnValue(throwError(() => problem(404, 'resource.not_found')));
      await type(input('business-name'), 'Frank Air');
      await save();

      expect(query('app-banner.banner-danger')!.textContent).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Resource_not_found],
      );
    });

    it('counts a retry that gets a 409 as saved when the latest profile is what was typed (the answer was lost)', async () => {
      // The first save reached the server, but its answer never came back.
      updateProvider.mockReturnValueOnce(
        throwError(() => new SwaggerException('Network', 0, '', {}, null)),
      );
      await type(input('business-name'), 'Frank Air');
      await save();
      expect(query('app-banner.banner-danger')).not.toBeNull();

      // So the retry carries the old version and gets a 409; the latest profile has what was typed.
      const latest = profile({ businessName: 'Frank Air', version: 5 });
      updateProvider.mockReturnValueOnce(
        throwError(() => problem(409, 'resource.changed_elsewhere')),
      );
      getProvider.mockReturnValue(of(latest));
      query<HTMLButtonElement>('app-banner button')!.click();
      await settle();

      expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
      expect(query('app-banner')).toBeNull();
      expect(toast.toast()?.message).toBe('Saved.');
      expect(input('business-name').value).toBe('Frank Air');
      expect(query('app-document-preview')).not.toBeNull();

      // The next edit goes with the version of the latest profile.
      updateProvider.mockReturnValueOnce(of(profile({ businessName: 'Frank Air 2', version: 6 })));
      await type(input('business-name'), 'Frank Air 2');
      await save();
      expect(updateProvider.mock.calls[2][1].version).toBe(5);
    });

    it('keeps the conflict banner on a 409 when the latest profile differs from what was typed', async () => {
      updateProvider.mockReturnValue(throwError(() => problem(409, 'resource.changed_elsewhere')));
      getProvider.mockReturnValue(of(profile({ businessName: 'Someone else', version: 5 })));
      await type(input('business-name'), 'Frank Air');
      await save();

      expect(query('app-banner.banner-warning')).not.toBeNull();
      expect(input('business-name').value).toBe('Frank Air');
      expect(toast.toast()).toBeNull();
    });

    it('Try again after the profile was saved and the logo failed sends only the logo', async () => {
      const afterFields = profile({ businessName: 'Frank Air', version: 5 });
      const afterLogo = profile({
        businessName: 'Frank Air',
        version: 6,
        logoUrl: 'https://blob/logo.png',
      });
      updateProvider.mockReturnValue(of(afterFields));
      uploadProviderLogo.mockReturnValueOnce(
        throwError(() => new SwaggerException('Network', 0, '', {}, null)),
      );

      await chooseLogo(png());
      await type(input('business-name'), 'Frank Air');
      await save();

      expect(query('app-banner.banner-danger')).not.toBeNull();
      expect(query('.logo-image')).not.toBeNull();
      expect(toast.toast()).toBeNull();

      uploadProviderLogo.mockReturnValueOnce(of(afterLogo));
      query<HTMLButtonElement>('app-banner button')!.click();
      await settle();

      expect(updateProvider).toHaveBeenCalledTimes(1);
      expect(uploadProviderLogo).toHaveBeenCalledTimes(2);
      expect(toast.toast()?.message).toBe('Saved.');
      expect(query('app-banner')).toBeNull();
    });

    it('uses the version of the profile answer for the next edit (no 409 after the own upload)', async () => {
      uploadProviderLogo.mockReturnValue(
        of(profile({ version: 5, logoUrl: 'https://blob/logo.png' })),
      );
      updateProvider.mockReturnValue(of(profile({ businessName: 'Frank Air', version: 6 })));

      await chooseLogo(png());
      await save();
      await type(input('business-name'), 'Frank Air');
      await save();

      expect(updateProvider.mock.calls[0][1].version).toBe(5);
    });

    it('shows the warning banner for a 409 with Reload, which asks the page to read again and keeps everything until the new profile arrives', async () => {
      updateProvider.mockReturnValue(throwError(() => problem(409, 'resource.changed_elsewhere')));
      const reloadRequested = vi.fn();
      fixture.componentInstance.reloadRequested.subscribe(reloadRequested);
      drafts.save({
        version: 4,
        values: { businessName: 'x', phone1: '', phone2: '', address: '', email: '' },
        logo: null,
      });

      await type(input('business-name'), 'Frank Air');
      await save();

      const banner = query<HTMLElement>('app-banner.banner-warning')!;
      expect(banner.textContent).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere],
      );
      expect(banner.querySelector('button')!.textContent?.trim()).toBe('Reload');

      banner.querySelector('button')!.click();
      await settle();

      expect(reloadRequested).toHaveBeenCalledOnce();
      // The read may still fail: until the new profile is here, the typed values and the draft are kept.
      expect(input('business-name').value).toBe('Frank Air');
      expect(query('app-banner.banner-warning')).not.toBeNull();
      expect(drafts.restore(4)).not.toBeNull();

      // The new profile arrives: the form is rebuilt from it and the draft is gone.
      fixture.componentRef.setInput(
        'profile',
        profile({ businessName: 'Changed elsewhere', version: 9 }),
      );
      fixture.detectChanges();
      await settle();

      expect(input('business-name').value).toBe('Changed elsewhere');
      expect(query('app-banner')).toBeNull();
      expect(drafts.restore(4)).toBeNull();
      expect(drafts.restore(9)).toBeNull();

      // Nothing is written back when the form is left now.
      fixture.destroy();
      expect(drafts.restore(9)).toBeNull();
    });

    it('rebuilds the form from the new profile when the page gives one (after Reload)', async () => {
      await type(input('business-name'), 'Typed');

      fixture.componentRef.setInput(
        'profile',
        profile({ businessName: 'Changed elsewhere', version: 9 }),
      );
      fixture.detectChanges();
      await settle();

      expect(input('business-name').value).toBe('Changed elsewhere');
    });

    it('shows the 409 of the logo step too', async () => {
      uploadProviderLogo.mockReturnValue(
        throwError(() => problem(409, 'resource.changed_elsewhere')),
      );

      await chooseLogo(png());
      await save();

      expect(query('app-banner.banner-warning')).not.toBeNull();
    });
  });

  describe('the busy state', () => {
    it('shows a spinner and aria-busy on Save while saving, and a status for screen readers', async () => {
      create();
      const answer = new Subject<ProviderProfileResponse>();
      updateProvider.mockReturnValue(answer);

      await type(input('business-name'), 'Frank Air');
      button('Save')!.click();
      await settle();

      expect(button('Save')!.disabled).toBe(true);
      expect(button('Save')!.getAttribute('aria-busy')).toBe('true');
      expect(query('[role="status"]')!.textContent).toContain('Saving your company profile');
      // What is being sent cannot be edited meanwhile.
      for (const id of ['business-name', 'phone-1', 'address', 'email']) {
        expect(input(id).readOnly, id).toBe(true);
      }

      answer.next(profile({ version: 5 }));
      answer.complete();
      await settle();
      expect(button('Save')!.disabled).toBe(false);
      expect(input('business-name').readOnly).toBe(false);
    });

    it('drops a logo whose decode finishes while Save runs, instead of letting Save clear it silently', async () => {
      create();
      const answer = new Subject<ProviderProfileResponse>();
      updateProvider.mockReturnValue(answer);
      let finishDecode: (bitmap: unknown) => void = () => undefined;
      vi.stubGlobal(
        'createImageBitmap',
        vi.fn(
          () =>
            new Promise((resolve) => {
              finishDecode = resolve;
            }),
        ),
      );

      const picker = query<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(picker, 'files', { configurable: true, value: [png()] });
      picker.dispatchEvent(new Event('change'));
      await type(input('business-name'), 'Frank Air');
      button('Save')!.click();
      await settle();

      finishDecode({ width: 100, height: 100, close: vi.fn() });
      await new Promise((resolve) => setTimeout(resolve));
      answer.next(profile({ businessName: 'Frank Air', version: 5 }));
      answer.complete();
      await settle();

      expect(query('.logo-image')).toBeNull();
      expect(query('button.upload')).not.toBeNull();
      expect(uploadProviderLogo).not.toHaveBeenCalled();
    });

    it('starts no second save while one is running, also when the form is submitted again', async () => {
      create();
      const answer = new Subject<ProviderProfileResponse>();
      updateProvider.mockReturnValue(answer);

      await type(input('business-name'), 'Frank Air');
      button('Save')!.click();
      await settle();
      // The button is disabled; Enter in a field and a script submit the form itself.
      query<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();

      expect(updateProvider).toHaveBeenCalledOnce();

      answer.next(profile({ businessName: 'Frank Air', version: 5 }));
      answer.complete();
      await settle();
      expect(updateProvider).toHaveBeenCalledOnce();
      expect(toast.toast()?.message).toBe('Saved.');
    });
  });

  describe('the draft', () => {
    it('is written when the form is destroyed with changes, with the version and the staged logo', async () => {
      create();
      await type(input('business-name'), 'Typed');
      await chooseLogo(png());

      fixture.destroy();

      const draft = drafts.restore(4)!;
      expect(draft.version).toBe(4);
      expect(draft.values.businessName).toBe('Typed');
      expect(draft.logo).toMatchObject({ kind: 'file' });
      expect(localStorage.length).toBe(0);
    });

    it('is written for a staged logo alone', async () => {
      create();
      await chooseLogo(png());

      fixture.destroy();

      expect(drafts.restore(4)?.logo).toMatchObject({ kind: 'file' });
    });

    it('is not written when nothing changed, and a restored draft that was undone is dropped', async () => {
      create();
      fixture.destroy();
      expect(drafts.restore(4)).toBeNull();

      drafts.save({
        version: 4,
        values: {
          businessName: 'Typed',
          phone1: '(512) 555-0147',
          phone2: '',
          address: '',
          email: '',
        },
        logo: null,
      });
      create();
      await type(input('business-name'), "Frank's Heating & Air");
      await type(input('address'), '1208 Oak St, Austin, TX 78704');
      await type(input('email'), 'frank@franksheating.com');
      fixture.destroy();

      expect(drafts.restore(4)).toBeNull();
    });

    it('is restored for the same version: the typed values, the second phone and the staged logo', async () => {
      create();
      button('Add phone')!.click();
      await settle();
      await type(input('phone-2'), '7375550100');
      await type(input('business-name'), 'Typed');
      await type(input('email'), 'x@y.com');
      await chooseLogo(png());
      fixture.destroy();

      create();

      expect(input('business-name').value).toBe('Typed');
      expect(input('email').value).toBe('x@y.com');
      expect(input('phone-2').value).toBe('7375550100');
      expect(query<HTMLImageElement>('.logo-image')!.getAttribute('src')).toBe('blob:staged-logo');
    });

    it('keeps a staged logo removal across Back and return, and Save then sends the DELETE', async () => {
      const saved = profile({ logoUrl: 'https://blob/saved.png' });
      create(saved);
      button('Remove logo')!.click();
      await settle();
      fixture.destroy();
      expect(drafts.restore(4)?.logo).toEqual({ kind: 'remove' });

      create(saved);

      expect(query('button.upload')).not.toBeNull();
      expect(query('.logo-image')).toBeNull();
      removeProviderLogo.mockReturnValue(of(profile({ version: 5 })));
      await save();
      expect(removeProviderLogo).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
    });

    it('is dropped when it was made on an older version', async () => {
      create();
      await type(input('business-name'), 'Typed');
      fixture.destroy();

      create(profile({ version: 5, businessName: 'Newer' }));

      expect(input('business-name').value).toBe('Newer');
      expect(drafts.restore(5)).toBeNull();
    });

    it('is cleared by a successful save', async () => {
      drafts.save({
        version: 4,
        values: {
          businessName: 'Typed',
          phone1: '(512) 555-0147',
          phone2: '',
          address: '',
          email: '',
        },
        logo: null,
      });
      create();
      expect(input('business-name').value).toBe('Typed');
      updateProvider.mockReturnValue(of(profile({ businessName: 'Typed', version: 5 })));

      await save();
      expect(drafts.restore(5)).toBeNull();
      expect(drafts.restore(4)).toBeNull();

      // And leaving the form now writes nothing: it is saved.
      fixture.destroy();
      expect(drafts.restore(5)).toBeNull();
    });
  });

  it('puts nothing in localStorage', async () => {
    create();
    updateProvider.mockReturnValue(of(profile({ businessName: 'Frank Air', version: 5 })));
    await type(input('business-name'), 'Frank Air');
    await save();
    fixture.destroy();

    expect(localStorage.length).toBe(0);
  });
});
