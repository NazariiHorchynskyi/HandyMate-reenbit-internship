import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ERROR_MESSAGES } from '../../api/error-messages';
import {
  ApiProblemDetailsCode,
  ProviderProfileResponse,
  ProvidersClient,
  SwaggerException,
  UpdateProfileRequest,
} from '../../api/generated/api-client';
import { CompanyProfileService, ProfileFields } from './company-profile.service';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

function profile(
  version: number,
  overrides: Partial<ProviderProfileResponse> = {},
): ProviderProfileResponse {
  return {
    id: PROVIDER_ID,
    timeZoneId: 'America/Chicago',
    trialStartedAt: '2026-11-11T12:00:00Z',
    businessName: 'Frank',
    phones: ['5125550147'],
    address: undefined,
    email: undefined,
    version,
    readyToSend: true,
    taxName: undefined,
    taxRate: 0,
    logoUrl: undefined,
    ...overrides,
  };
}

const FIELDS: ProfileFields = {
  businessName: "Frank's Heating",
  phones: ['5125550147', '7375550100'],
  address: '12 Main St',
  email: undefined,
};

function problem(status: number, code: string, errors?: unknown) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('CompanyProfileService', () => {
  const updateProvider = vi.fn<(id: string, body: UpdateProfileRequest) => unknown>();
  const uploadProviderLogo =
    vi.fn<(id: string, logo: { data: unknown; fileName: string }) => unknown>();
  const removeProviderLogo = vi.fn<(id: string) => unknown>();
  const getProvider = vi.fn<(id: string) => unknown>();
  let service: CompanyProfileService;

  const logoFile = new File([new Uint8Array(5)], 'logo.png', { type: 'image/png' });

  beforeEach(() => {
    updateProvider.mockReset();
    uploadProviderLogo.mockReset();
    removeProviderLogo.mockReset();
    // The read after a 409 fails unless a test says otherwise.
    getProvider.mockReset();
    getProvider.mockReturnValue(throwError(() => new SwaggerException('Network', 0, '', {}, null)));
    TestBed.configureTestingModule({
      providers: [
        CompanyProfileService,
        {
          provide: ProvidersClient,
          useValue: { updateProvider, uploadProviderLogo, removeProviderLogo, getProvider },
        },
      ],
    });
    service = TestBed.inject(CompanyProfileService);
  });

  it('sends nothing when nothing changed, and says it is saved', async () => {
    const current = profile(4);

    await expect(service.save({ profile: current, fields: null, logo: null })).resolves.toEqual({
      kind: 'saved',
      profile: current,
      sent: false,
    });
    expect(updateProvider).not.toHaveBeenCalled();
    expect(uploadProviderLogo).not.toHaveBeenCalled();
    expect(removeProviderLogo).not.toHaveBeenCalled();
    expect(service.saving()).toBe(false);
  });

  it('fields only: one PUT with the last version, no logo request', async () => {
    const saved = profile(5, { businessName: "Frank's Heating" });
    updateProvider.mockReturnValue(of(saved));

    const result = await service.save({ profile: profile(4), fields: FIELDS, logo: null });

    expect(result).toEqual({ kind: 'saved', profile: saved, sent: true });
    expect(updateProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
      businessName: "Frank's Heating",
      phones: ['5125550147', '7375550100'],
      address: '12 Main St',
      email: undefined,
      version: 4,
    });
    expect(uploadProviderLogo).not.toHaveBeenCalled();
  });

  it('logo only: only the logo PUT, with the file as the field logo', async () => {
    const saved = profile(5, { logoUrl: 'https://blob/x.png' });
    uploadProviderLogo.mockReturnValue(of(saved));

    const result = await service.save({
      profile: profile(4),
      fields: null,
      logo: { kind: 'file', file: logoFile },
    });

    expect(result).toEqual({ kind: 'saved', profile: saved, sent: true });
    expect(updateProvider).not.toHaveBeenCalled();
    expect(uploadProviderLogo).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
      data: logoFile,
      fileName: 'logo.png',
    });
  });

  it('a removed logo: DELETE of the logo', async () => {
    const saved = profile(5);
    removeProviderLogo.mockReturnValue(of(saved));

    const result = await service.save({
      profile: profile(4, { logoUrl: 'https://blob/x.png' }),
      fields: null,
      logo: { kind: 'remove' },
    });

    expect(result).toEqual({ kind: 'saved', profile: saved, sent: true });
    expect(removeProviderLogo).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
    expect(updateProvider).not.toHaveBeenCalled();
  });

  it('both: the profile first, then the logo, and the answer is the logo answer (the last version)', async () => {
    const afterFields = profile(5);
    const afterLogo = profile(6, { logoUrl: 'https://blob/y.png' });
    updateProvider.mockReturnValue(of(afterFields));
    uploadProviderLogo.mockReturnValue(of(afterLogo));

    const result = await service.save({
      profile: profile(4),
      fields: FIELDS,
      logo: { kind: 'file', file: logoFile },
    });

    expect(result).toEqual({ kind: 'saved', profile: afterLogo, sent: true });
    expect(updateProvider.mock.invocationCallOrder[0]).toBeLessThan(
      uploadProviderLogo.mock.invocationCallOrder[0],
    );
  });

  it('when the logo step fails after the profile step, hands back the saved profile, so a retry sends only the logo', async () => {
    const afterFields = profile(5);
    updateProvider.mockReturnValue(of(afterFields));
    uploadProviderLogo.mockReturnValue(
      throwError(() => new SwaggerException('Network', 0, '', {}, null)),
    );

    const first = await service.save({
      profile: profile(4),
      fields: FIELDS,
      logo: { kind: 'file', file: logoFile },
    });

    expect(first).toEqual({
      kind: 'failed',
      error: { kind: 'network' },
      step: 'logo',
      profile: afterFields,
    });

    // The screen compares the form with the profile handed back: no field differs, so none is sent.
    const afterLogo = profile(6, { logoUrl: 'https://blob/y.png' });
    uploadProviderLogo.mockReturnValue(of(afterLogo));
    const retry = await service.save({
      profile: first.kind === 'failed' ? first.profile : profile(0),
      fields: null,
      logo: { kind: 'file', file: logoFile },
    });

    expect(retry).toEqual({ kind: 'saved', profile: afterLogo, sent: true });
    expect(updateProvider).toHaveBeenCalledOnce();
    expect(uploadProviderLogo).toHaveBeenCalledTimes(2);
  });

  it('when the profile step fails, hands back the profile it was given and does not try the logo', async () => {
    const current = profile(4);
    updateProvider.mockReturnValue(
      throwError(() => new SwaggerException('Network', 0, '', {}, null)),
    );

    const result = await service.save({
      profile: current,
      fields: FIELDS,
      logo: { kind: 'file', file: logoFile },
    });

    expect(result).toEqual({
      kind: 'failed',
      error: { kind: 'network' },
      step: 'profile',
      profile: current,
    });
    expect(uploadProviderLogo).not.toHaveBeenCalled();
  });

  it('maps a 400 with fields to field errors, on the profile step', async () => {
    updateProvider.mockReturnValue(
      throwError(() =>
        problem(400, 'validation.failed', [
          { field: 'address', code: 'profile.too_long' },
          { field: 'address', code: 'profile.address_invalid' },
        ]),
      ),
    );

    const result = await service.save({ profile: profile(4), fields: FIELDS, logo: null });

    expect(result).toMatchObject({
      kind: 'failed',
      step: 'profile',
      error: {
        kind: 'fields',
        fields: {
          address: [
            ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
            ERROR_MESSAGES[ApiProblemDetailsCode.Profile_address_invalid],
          ],
        },
      },
    });
  });

  it.each(['profile', 'logo'] as const)(
    'maps a 409 on the %s step to the conflict',
    async (step) => {
      const conflict = problem(409, 'resource.changed_elsewhere');
      if (step === 'profile') {
        updateProvider.mockReturnValue(throwError(() => conflict));
      } else {
        uploadProviderLogo.mockReturnValue(throwError(() => conflict));
      }

      const result = await service.save({
        profile: profile(4),
        fields: step === 'profile' ? FIELDS : null,
        logo: { kind: 'file', file: logoFile },
      });

      expect(result).toMatchObject({ kind: 'failed', step, error: { kind: 'conflict' } });
    },
  );

  describe('a 409 on the profile step after a lost response (1.7-T3)', () => {
    const conflict = () => throwError(() => problem(409, 'resource.changed_elsewhere'));
    // What the first try saved: the answer was lost, so the screen still holds version 4.
    const savedByFirstTry = profile(5, {
      businessName: "Frank's Heating",
      phones: ['5125550147', '7375550100'],
      address: '12 Main St',
      email: undefined,
    });

    it('counts it as saved when the latest profile has what was typed, without a second PUT', async () => {
      updateProvider.mockReturnValue(conflict());
      getProvider.mockReturnValue(of(savedByFirstTry));

      const result = await service.save({ profile: profile(4), fields: FIELDS, logo: null });

      expect(result).toEqual({ kind: 'saved', profile: savedByFirstTry, sent: true });
      expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
      expect(updateProvider).toHaveBeenCalledOnce();
      expect(service.saving()).toBe(false);
    });

    it('compares an empty address or email with none, and the email trimmed', async () => {
      updateProvider.mockReturnValue(conflict());
      getProvider.mockReturnValue(
        of(profile(5, { ...savedByFirstTry, address: null as never, email: ' a@b.com ' })),
      );

      const result = await service.save({
        profile: profile(4),
        fields: { ...FIELDS, address: undefined, email: 'a@b.com' },
        logo: null,
      });

      expect(result).toMatchObject({ kind: 'saved' });
    });

    it('goes on to the staged logo with the latest version', async () => {
      const afterLogo = profile(6, { ...savedByFirstTry, logoUrl: 'https://blob/y.png' });
      updateProvider.mockReturnValue(conflict());
      getProvider.mockReturnValue(of(savedByFirstTry));
      uploadProviderLogo.mockReturnValue(of(afterLogo));

      const result = await service.save({
        profile: profile(4),
        fields: FIELDS,
        logo: { kind: 'file', file: logoFile },
      });

      expect(result).toEqual({ kind: 'saved', profile: afterLogo, sent: true });
      expect(uploadProviderLogo).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
        data: logoFile,
        fileName: 'logo.png',
      });
    });

    it('keeps the conflict when the latest profile differs from what was typed', async () => {
      const current = profile(4);
      updateProvider.mockReturnValue(conflict());
      getProvider.mockReturnValue(of(profile(5, { ...savedByFirstTry, address: '99 Elm St' })));

      const result = await service.save({
        profile: current,
        fields: FIELDS,
        logo: { kind: 'file', file: logoFile },
      });

      expect(result).toEqual({
        kind: 'failed',
        error: { kind: 'conflict' },
        step: 'profile',
        profile: current,
      });
      expect(uploadProviderLogo).not.toHaveBeenCalled();
    });

    it('keeps the conflict when the latest profile cannot be read', async () => {
      updateProvider.mockReturnValue(conflict());

      const result = await service.save({ profile: profile(4), fields: FIELDS, logo: null });

      expect(result).toMatchObject({
        kind: 'failed',
        step: 'profile',
        error: { kind: 'conflict' },
      });
      expect(getProvider).toHaveBeenCalledOnce();
    });

    it('does not read the profile for a failure that is not a 409', async () => {
      updateProvider.mockReturnValue(
        throwError(() => new SwaggerException('Network', 0, '', {}, null)),
      );

      await service.save({ profile: profile(4), fields: FIELDS, logo: null });

      expect(getProvider).not.toHaveBeenCalled();
    });
  });

  it('maps a 429 on the logo to a text for the logo card', async () => {
    uploadProviderLogo.mockReturnValue(throwError(() => problem(429, 'rate_limit.exceeded')));

    const result = await service.save({
      profile: profile(4),
      fields: null,
      logo: { kind: 'file', file: logoFile },
    });

    expect(result).toMatchObject({
      kind: 'failed',
      step: 'logo',
      error: { kind: 'logo', message: ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded] },
    });
  });

  it('after a logo-only save, the next edit goes with the version the logo answer brought', async () => {
    const afterLogo = profile(5, { logoUrl: 'https://blob/y.png' });
    uploadProviderLogo.mockReturnValue(of(afterLogo));
    const first = await service.save({
      profile: profile(4),
      fields: null,
      logo: { kind: 'file', file: logoFile },
    });
    if (first.kind !== 'saved') {
      throw new Error('expected the logo to be saved');
    }

    updateProvider.mockReturnValue(of(profile(6)));
    await service.save({ profile: first.profile, fields: FIELDS, logo: null });

    expect(updateProvider).toHaveBeenCalledWith(
      PROVIDER_ID,
      expect.objectContaining({ version: 5 }),
    );
  });

  it('is busy while a save is on its way and sends only one at a time', async () => {
    const answer = new Subject<ProviderProfileResponse>();
    updateProvider.mockReturnValue(answer);

    const first = service.save({ profile: profile(4), fields: FIELDS, logo: null });
    expect(service.saving()).toBe(true);
    await expect(
      service.save({ profile: profile(4), fields: FIELDS, logo: null }),
    ).resolves.toEqual({ kind: 'busy' });
    expect(updateProvider).toHaveBeenCalledTimes(1);

    answer.next(profile(5));
    answer.complete();
    await first;
    expect(service.saving()).toBe(false);
  });
});
