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
import { JobsPage } from './jobs-page';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = { email: 'frank@x.com', emailVerified: true, providerId: PROVIDER_ID };

function profile(businessName: string | undefined): ProviderProfileResponse {
  return {
    id: PROVIDER_ID,
    timeZoneId: 'America/New_York',
    trialStartedAt: '2026-11-11T12:00:00Z',
    businessName,
    phones: [],
    address: undefined,
    email: undefined,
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
  let fixture: ComponentFixture<JobsPage>;

  beforeEach(() => {
    user = signal<MeResponse | null>(null);
    loaded = signal(false);
    response = new Subject<ProviderProfileResponse>();
    getProvider = vi.fn(() => response);
    TestBed.configureTestingModule({
      providers: [
        // A stub: the shell provides the real one, which has its own tests.
        { provide: CurrentUserService, useValue: { user, loaded } },
        { provide: ProvidersClient, useValue: { getProvider } },
      ],
    });
    fixture = TestBed.createComponent(JobsPage);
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

  /** Renders without `whenStable`: a profile request still on its way keeps the app unstable on purpose. */
  async function render() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function signIn() {
    user.set(ME);
    loaded.set(true);
    await render();
  }

  it('shows the screen title "Jobs" and nothing else while /api/me loads', async () => {
    await render();

    expect(root().querySelector('h1.title')?.textContent).toBe('Jobs');
    expect(greeting()).toBeUndefined();
    expect(text()).toBeUndefined();
    expect(getProvider).not.toHaveBeenCalled();
  });

  it('shows nothing under the title while the profile loads', async () => {
    await signIn();

    expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
    expect(greeting()).toBeUndefined();
  });

  it('greets with the business name', async () => {
    await signIn();
    response.next(profile("Frank's Heating"));
    await render();

    expect(greeting()).toBe("Welcome, Frank's Heating.");
    expect(text()).toBe('Start with your first Estimate.');
  });

  it('says "Welcome." without a business name (Skip for now)', async () => {
    await signIn();
    response.next(profile(undefined));
    await render();

    expect(greeting()).toBe('Welcome.');
    expect(text()).toBe('Start with your first Estimate.');
  });

  it('says "Welcome." with no error when the profile fails', async () => {
    await signIn();
    response.error(new Error('offline'));
    await render();

    expect(greeting()).toBe('Welcome.');
    expect(text()).toBe('Start with your first Estimate.');
    expect(root().querySelector('app-banner')).toBeNull();
  });

  it('says "Welcome." without asking for the profile when /api/me failed', async () => {
    loaded.set(true);
    await render();

    expect(greeting()).toBe('Welcome.');
    expect(getProvider).not.toHaveBeenCalled();
  });

  it('shows no New Estimate, customer link, cards or bell yet', async () => {
    await signIn();
    response.next(profile('Frank'));
    await render();

    expect(root().querySelectorAll('button, a')).toHaveLength(0);
  });
});
