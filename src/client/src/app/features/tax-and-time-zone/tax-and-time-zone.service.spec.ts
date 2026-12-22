import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject } from 'rxjs';
import type { Mock } from 'vitest';
import {
  ApiProblemDetails,
  ApiProblemDetailsCode,
  MeResponse,
  ProviderProfileResponse,
  ProvidersClient,
  UpdateTaxAndTimeZoneRequest,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { DefaultTimeZoneNoticeService } from '../../shared/time/default-time-zone-notice.service';
import { COULD_NOT_SAVE_MESSAGE } from './tax-and-time-zone-errors';
import { TaxAndTimeZoneDraft, TaxAndTimeZoneService, toRequest } from './tax-and-time-zone.service';
import { TaxAndTimeZoneModel } from './tax-rules';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = {
  email: 'frank@x.com',
  emailVerified: true,
  providerId: PROVIDER_ID,
  timeZoneId: 'America/Chicago',
};
const VALUES: TaxAndTimeZoneModel = {
  taxName: 'Sales tax',
  taxRate: '8.875',
  timeZoneId: 'America/Chicago',
};
const DRAFT: TaxAndTimeZoneDraft = { values: VALUES, version: 3, defaulted: false };

describe('toRequest', () => {
  it('sends the typed rate as a number, the trimmed name, the zone and the version', () => {
    expect(toRequest({ ...VALUES, taxName: '  Ann’s tax ' }, 3)).toEqual({
      taxName: 'Ann’s tax',
      taxRate: 8.875,
      timeZoneId: 'America/Chicago',
      version: 3,
    });
  });

  it('sends the rate without extra zeros, parsed and never computed', () => {
    expect(toRequest({ ...VALUES, taxRate: '08.500' }, 1).taxRate).toBe(8.5);
    expect(toRequest({ ...VALUES, taxRate: '0.001' }, 1).taxRate).toBe(0.001);
  });

  it.each([['0'], ['0.'], ['0.000']])('leaves the name out at %j (no tax)', (rate) => {
    const request = toRequest({ ...VALUES, taxRate: rate }, 1);
    expect(request.taxName).toBeUndefined();
    expect(request.taxRate).toBe(0);
    expect(JSON.parse(JSON.stringify(request))).not.toHaveProperty('taxName');
  });

  it('leaves out a name of spaces and a missing rate (the client rules stop them before Save)', () => {
    const request = toRequest({ ...VALUES, taxName: '   ', taxRate: '' }, 1);
    expect(request.taxName).toBeUndefined();
    expect(request.taxRate).toBeUndefined();
  });
});

describe('TaxAndTimeZoneService', () => {
  let updateTaxAndTimeZone: Mock<
    (id: string, body: UpdateTaxAndTimeZoneRequest) => Observable<ProviderProfileResponse>
  >;
  let response: Subject<ProviderProfileResponse>;
  let user: ReturnType<typeof signal<MeResponse | null>>;
  let reload: Mock<() => Promise<void>>;
  let service: TaxAndTimeZoneService;

  beforeEach(() => {
    response = new Subject<ProviderProfileResponse>();
    updateTaxAndTimeZone = vi.fn(() => response);
    user = signal<MeResponse | null>(ME);
    reload = vi.fn(() => Promise.resolve());

    TestBed.configureTestingModule({
      providers: [
        TaxAndTimeZoneService,
        { provide: ProvidersClient, useValue: { updateTaxAndTimeZone } },
        // A stub: CurrentUserService has its own tests.
        { provide: CurrentUserService, useValue: { user, reload } },
      ],
    });
    service = TestBed.inject(TaxAndTimeZoneService);
  });

  function profile(): ProviderProfileResponse {
    return {
      id: PROVIDER_ID,
      taxName: 'Sales tax',
      taxRate: 8.875,
      version: 4,
    } as ProviderProfileResponse;
  }

  it('has no draft at first', () => {
    expect(service.draft()).toBeNull();
  });

  it('keeps a draft and drops it', () => {
    service.keep(DRAFT);
    expect(service.draft()).toEqual(DRAFT);

    service.drop();
    expect(service.draft()).toBeNull();
  });

  it('a save clears the "Eastern Time is set by default" notice of Home, a failed one keeps it (BUG-040)', async () => {
    const notice = TestBed.inject(DefaultTimeZoneNoticeService);
    notice.signedUp('Europe/Kyiv');

    const failed = service.save(VALUES, 3);
    response.error(new Error('offline'));
    await failed;
    expect(notice.isDefault('America/New_York')).toBe(true);

    response = new Subject<ProviderProfileResponse>();
    const saved = service.save(VALUES, 3);
    response.next(profile());
    response.complete();
    await saved;
    expect(notice.isDefault('America/New_York')).toBe(false);
  });

  it('sends the values for the Provider from /api/me and returns the saved profile', async () => {
    const result = service.save(VALUES, 3);
    response.next(profile());
    response.complete();

    await expect(result).resolves.toEqual({ kind: 'success', profile: profile() });
    expect(updateTaxAndTimeZone).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
      taxName: 'Sales tax',
      taxRate: 8.875,
      timeZoneId: 'America/Chicago',
      version: 3,
    });
  });

  it('drops the draft after a successful save', async () => {
    service.keep(DRAFT);
    const result = service.save(VALUES, 3);
    response.next(profile());
    response.complete();
    await result;

    expect(service.draft()).toBeNull();
  });

  it('reads the current user again after a successful save, so the new time zone reaches the Visits', async () => {
    const result = service.save(VALUES, 3);
    expect(reload).not.toHaveBeenCalled();

    response.next(profile());
    response.complete();
    await result;

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('is busy while the request is on its way and sends only one at a time', async () => {
    const first = service.save(VALUES, 3);

    expect(service.submitting()).toBe(true);
    await expect(service.save(VALUES, 3)).resolves.toEqual({ kind: 'busy' });
    expect(updateTaxAndTimeZone).toHaveBeenCalledTimes(1);

    response.next(profile());
    response.complete();
    await first;
    expect(service.submitting()).toBe(false);
  });

  it('returns a failure as the error of the screen and keeps the draft', async () => {
    service.keep(DRAFT);
    const conflict: ApiProblemDetails = {
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      code: ApiProblemDetailsCode.Resource_changed_elsewhere,
    };
    const result = service.save(VALUES, 3);
    response.error(conflict);

    await expect(result).resolves.toEqual({
      kind: 'conflict',
      message: 'This was changed on another device. Reload to see the latest.',
    });
    expect(service.draft()).toEqual(DRAFT);
    expect(service.submitting()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('sends nothing without a Provider id', async () => {
    user.set(null);

    await expect(service.save(VALUES, 3)).resolves.toEqual({
      kind: 'form',
      message: COULD_NOT_SAVE_MESSAGE,
      canRetry: true,
    });
    expect(updateTaxAndTimeZone).not.toHaveBeenCalled();
  });
});
