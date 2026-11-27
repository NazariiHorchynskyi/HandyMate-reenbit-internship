import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import type { Mock } from 'vitest';
import {
  MeResponse,
  ProviderProfileResponse,
  ProvidersClient,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import {
  DEFAULT_ERROR_TEXT,
  SKELETON_DELAY_MS,
} from '../../../shared/ui/screen-state/screen-state';
import { JobsPage } from './jobs-page';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = {
  email: 'frank@x.com',
  emailVerified: true,
  providerId: PROVIDER_ID,
  timeZoneId: 'America/Chicago',
};

function profile(businessName: string | undefined): ProviderProfileResponse {
  return {
    id: PROVIDER_ID,
    timeZoneId: 'America/New_York',
    trialStartedAt: '2026-11-11T12:00:00Z',
    businessName,
    phones: [],
    address: undefined,
    email: undefined,
    taxName: undefined,
    taxRate: 0,
    version: 1,
    readyToSend: false,
    logoUrl: undefined,
  };
}

describe('JobsPage', () => {
  let user: WritableSignal<MeResponse | null>;
  let loaded: WritableSignal<boolean>;
  let response: Subject<ProviderProfileResponse>;
  let getProvider: Mock<(id: string) => Subject<ProviderProfileResponse>>;
  let reloadMe: Mock<() => Promise<void>>;
  let meAnswer: (me: MeResponse | null) => void;
  let fixture: ComponentFixture<JobsPage>;

  beforeEach(() => {
    vi.useFakeTimers();
    user = signal<MeResponse | null>(null);
    loaded = signal(false);
    response = new Subject<ProviderProfileResponse>();
    getProvider = vi.fn(() => response);
    // As CurrentUserService.reload: keeps the old answer until the new one, never throws.
    reloadMe = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          meAnswer = (me) => {
            if (me) {
              user.set(me);
            }
            resolve();
          };
        }),
    );
    TestBed.configureTestingModule({
      providers: [
        // A stub: the shell provides the real one, which has its own tests.
        { provide: CurrentUserService, useValue: { user, loaded, reload: reloadMe } },
        { provide: ProvidersClient, useValue: { getProvider } },
      ],
    });
    fixture = TestBed.createComponent(JobsPage);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function greeting(): string | undefined {
    return root().querySelector('.greeting')?.textContent?.trim();
  }

  function text(): string | undefined {
    return root().querySelector('.text')?.textContent?.trim();
  }

  function skeletonLines(): number {
    return root().querySelectorAll('app-screen-state app-skeleton').length;
  }

  function error(): string | undefined {
    return root().querySelector('[role="alert"] .text')?.textContent?.trim();
  }

  function tryAgain(): HTMLButtonElement | null {
    return root().querySelector<HTMLButtonElement>('app-banner.error button.action');
  }

  /** Lets `ms` pass, then renders. No `whenStable`: a request on its way keeps the app unstable on purpose. */
  async function render(ms = 0) {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  async function signIn() {
    user.set(ME);
    loaded.set(true);
    await render();
  }

  it('has no heading of its own (the title is in the screen header) and shows nothing while /api/me loads', async () => {
    await render();

    expect(root().querySelector('h1')).toBeNull();
    expect(greeting()).toBeUndefined();
    expect(text()).toBeUndefined();
    expect(skeletonLines()).toBe(0);
    expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
    expect(getProvider).not.toHaveBeenCalled();
  });

  it('shows nothing for 300 ms while the profile loads, then a two-line skeleton', async () => {
    await signIn();

    expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
    expect(greeting()).toBeUndefined();
    expect(skeletonLines()).toBe(0);

    await render(SKELETON_DELAY_MS);
    expect(skeletonLines()).toBe(2);
    expect(greeting()).toBeUndefined();
  });

  it('shows no skeleton when /api/me and the profile answer within 300 ms', async () => {
    await render(); // The load starts: /api/me is on its way.
    await render(200);
    await signIn(); // /api/me answered at 200 ms; the profile is on its way.
    await render(SKELETON_DELAY_MS - 200 - 1);

    // 299 ms of loading: still nothing.
    expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
    expect(skeletonLines()).toBe(0);
    expect(greeting()).toBeUndefined();

    response.next(profile("Frank's Heating"));
    await render();
    expect(greeting()).toBe("Welcome, Frank's Heating.");

    await render(SKELETON_DELAY_MS);
    expect(skeletonLines()).toBe(0);
    expect(greeting()).toBe("Welcome, Frank's Heating.");
  });

  it('greets with the business name', async () => {
    await signIn();
    response.next(profile("Frank's Heating"));
    await render();

    expect(greeting()).toBe("Welcome, Frank's Heating.");
    expect(text()).toBe('Start with your first Estimate.');
    expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBeNull();
  });

  it('says "Welcome." without a business name (Skip for now)', async () => {
    await signIn();
    response.next(profile(undefined));
    await render();

    expect(greeting()).toBe('Welcome.');
    expect(text()).toBe('Start with your first Estimate.');
  });

  describe('when the profile fails', () => {
    beforeEach(async () => {
      await signIn();
      response.error(new Error('offline'));
      await render();
    });

    it(`says the default "Couldn't load" message with Try again, and no greeting`, () => {
      expect(error()).toBe(DEFAULT_ERROR_TEXT);
      expect(tryAgain()?.textContent?.trim()).toBe('Try again');
      expect(greeting()).toBeUndefined();
    });

    it('reads the profile again on Try again: loading, then the greeting', async () => {
      response = new Subject<ProviderProfileResponse>();
      tryAgain()!.click();
      await render();

      expect(getProvider).toHaveBeenCalledTimes(2);
      expect(reloadMe).not.toHaveBeenCalled();
      expect(error()).toBeUndefined();
      expect(skeletonLines()).toBe(0);
      await render(SKELETON_DELAY_MS);
      expect(skeletonLines()).toBe(2);

      response.next(profile('Frank'));
      await render();
      expect(greeting()).toBe('Welcome, Frank.');
    });
  });

  describe('when /api/me failed', () => {
    beforeEach(async () => {
      loaded.set(true);
      await render();
    });

    it(`says the default "Couldn't load" message with Try again, without asking for the profile`, () => {
      expect(error()).toBe(DEFAULT_ERROR_TEXT);
      expect(tryAgain()).not.toBeNull();
      expect(getProvider).not.toHaveBeenCalled();
    });

    it('reads /api/me again on Try again, then the profile, then greets', async () => {
      tryAgain()!.click();
      await render();

      expect(reloadMe).toHaveBeenCalledOnce();
      expect(error()).toBeUndefined();

      meAnswer(ME);
      await render();
      expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
      response.next(profile('Frank'));
      await render();

      expect(greeting()).toBe('Welcome, Frank.');
    });

    it('is back to the error when /api/me fails again', async () => {
      tryAgain()!.click();
      await render();
      meAnswer(null);
      await render();

      expect(error()).toBe(DEFAULT_ERROR_TEXT);
    });
  });

  it('shows no New Estimate, customer link, cards or bell yet', async () => {
    await signIn();
    response.next(profile('Frank'));
    await render();

    expect(root().querySelectorAll('button, a')).toHaveLength(0);
  });
});
