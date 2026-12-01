import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, Subject, throwError } from 'rxjs';
import type { Mock, MockInstance } from 'vitest';
import { ERROR_MESSAGES, NETWORK_ERROR_MESSAGE } from '../../api/error-messages';
import {
  ApiProblemDetailsCode,
  MeResponse,
  OnboardingRequest,
  ProviderProfileResponse,
  ProvidersClient,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { AFTER_ONBOARDING_PATH, OnboardingService } from './onboarding.service';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = {
  email: 'frank@x.com',
  emailVerified: false,
  providerId: PROVIDER_ID,
  timeZoneId: 'America/Chicago',
};

describe('OnboardingService', () => {
  let completeOnboarding: Mock<
    (id: string, body: OnboardingRequest) => Observable<ProviderProfileResponse>
  >;
  let response: Subject<ProviderProfileResponse>;
  let user: ReturnType<typeof signal<MeResponse | null>>;
  let reload: Mock<() => Promise<void>>;
  let navigateByUrl: MockInstance<Router['navigateByUrl']>;
  let service: OnboardingService;

  beforeEach(() => {
    response = new Subject<ProviderProfileResponse>();
    completeOnboarding = vi.fn(() => response);
    user = signal<MeResponse | null>(ME);
    reload = vi.fn(() => Promise.resolve());

    TestBed.configureTestingModule({
      providers: [
        OnboardingService,
        { provide: ProvidersClient, useValue: { completeOnboarding } },
        // A stub: CurrentUserService has its own tests.
        { provide: CurrentUserService, useValue: { user, reload } },
      ],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service = TestBed.inject(OnboardingService);
  });

  function respond() {
    response.next({} as ProviderProfileResponse);
    response.complete();
  }

  it('sends the name and phone for the Provider from /api/me, then goes to / in place of onboarding', async () => {
    const result = service.complete("Frank's Heating", '(555) 234-5678');
    // The request is sent after the Provider id is read (an await), so answer on the next task.
    await new Promise((resolve) => setTimeout(resolve));
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(completeOnboarding).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID, {
      businessName: "Frank's Heating",
      phone: '(555) 234-5678',
    });
    expect(reload).not.toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledWith(AFTER_ONBOARDING_PATH, { replaceUrl: true });
    expect(AFTER_ONBOARDING_PATH).toBe('/');
  });

  it('is busy while the request is on its way and sends only one at a time', async () => {
    const first = service.complete('Frank', '5552345678');
    await Promise.resolve();

    expect(service.submitting()).toBe(true);
    await expect(service.complete('Frank', '5552345678')).resolves.toEqual({ kind: 'busy' });
    expect(completeOnboarding).toHaveBeenCalledTimes(1);

    respond();
    await first;
    expect(service.submitting()).toBe(false);
  });

  it('asks /api/me once more when it has not answered yet', async () => {
    user.set(null);
    reload.mockImplementation(() => {
      user.set(ME);
      return Promise.resolve();
    });

    const result = service.complete('Frank', '5552345678');
    await new Promise((resolve) => setTimeout(resolve));
    respond();

    await expect(result).resolves.toEqual({ kind: 'success' });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(completeOnboarding).toHaveBeenCalledWith(PROVIDER_ID, expect.anything());
  });

  it('sends nothing and returns the connection message when /api/me still has no answer', async () => {
    user.set(null);

    await expect(service.complete('Frank', '5552345678')).resolves.toEqual({
      kind: 'form',
      message: NETWORK_ERROR_MESSAGE,
    });
    expect(completeOnboarding).not.toHaveBeenCalled();
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(service.submitting()).toBe(false);
  });

  it('returns server field errors and stays on the page', async () => {
    completeOnboarding.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 400,
        code: 'validation.failed',
        errors: [{ field: 'phone', code: 'profile.phone_invalid' }],
      })),
    );

    await expect(service.complete('Frank', '5552345678')).resolves.toEqual({
      kind: 'fields',
      phone: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_phone_invalid],
    });
    expect(navigateByUrl).not.toHaveBeenCalled();
    expect(service.submitting()).toBe(false);
  });

  it('Skip for now goes to / in place of onboarding without a request', async () => {
    await service.skip();

    expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(AFTER_ONBOARDING_PATH, {
      replaceUrl: true,
    });
    expect(completeOnboarding).not.toHaveBeenCalled();
  });

  it('Skip for now does nothing while a save is on its way', async () => {
    const saving = service.complete('Frank', '5552345678');
    await Promise.resolve();

    await service.skip();
    expect(navigateByUrl).not.toHaveBeenCalled();

    respond();
    await saving;
  });
});
