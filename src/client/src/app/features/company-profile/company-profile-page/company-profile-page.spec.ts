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
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CompanyProfileDraftService } from '../company-profile-draft.service';
import { CompanyProfilePage } from './company-profile-page';

const PROVIDER_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';
const ME: MeResponse = {
  email: 'frank@x.com',
  emailVerified: true,
  providerId: PROVIDER_ID,
  timeZoneId: 'America/Chicago',
};

function profile(overrides: Partial<ProviderProfileResponse> = {}): ProviderProfileResponse {
  return {
    id: PROVIDER_ID,
    timeZoneId: 'America/Chicago',
    trialStartedAt: '2026-11-11T12:00:00Z',
    businessName: "Frank's Heating",
    phones: ['5125550147'],
    address: undefined,
    email: 'frank@franksheating.com',
    version: 1,
    readyToSend: true,
    taxName: undefined,
    taxRate: 0,
    logoUrl: undefined,
    ...overrides,
  };
}

describe('CompanyProfilePage', () => {
  let user: WritableSignal<MeResponse | null>;
  let loaded: WritableSignal<boolean>;
  let response: Subject<ProviderProfileResponse>;
  let getProvider: Mock<(id: string) => Subject<ProviderProfileResponse>>;
  let reloadMe: Mock<() => Promise<void>>;
  let meAnswer: (me: MeResponse | null) => void;
  let fixture: ComponentFixture<CompanyProfilePage>;
  let drafts: CompanyProfileDraftService;

  beforeEach(() => {
    vi.useFakeTimers();
    user = signal<MeResponse | null>(ME);
    loaded = signal(true);
    getProvider = vi.fn(() => {
      response = new Subject<ProviderProfileResponse>();
      return response;
    });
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
        // Stubs: the shell provides the real ones, which have their own tests.
        { provide: CurrentUserService, useValue: { user, loaded, reload: reloadMe } },
        { provide: ProvidersClient, useValue: { getProvider } },
        CompanyProfileDraftService,
        ToastService,
      ],
    });
    drafts = TestBed.inject(CompanyProfileDraftService);
    fixture = TestBed.createComponent(CompanyProfilePage);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  /** Lets the resource and the effects run, and renders. */
  async function settle(): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  }

  function nameField(): HTMLInputElement | null {
    return root().querySelector<HTMLInputElement>('#company-profile-business-name');
  }

  function answer(value: ProviderProfileResponse): void {
    response.next(value);
    response.complete();
  }

  it('reads the profile of the Provider from /api/me', async () => {
    await settle();

    expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
  });

  it('shows nothing for the first 300 ms, then the skeleton of five cards', async () => {
    await settle();
    expect(root().querySelector('.skeleton')).toBeNull();
    expect(root().querySelector('app-screen-state')!.getAttribute('aria-busy')).toBe('true');

    await vi.advanceTimersByTimeAsync(SKELETON_DELAY_MS);
    fixture.detectChanges();

    expect(root().querySelectorAll('.skeleton app-skeleton')).toHaveLength(5);
    expect(root().querySelector('form')).toBeNull();
  });

  it('shows the form with the profile once it is loaded', async () => {
    await settle();
    answer(profile());
    await settle();

    expect(nameField()!.value).toBe("Frank's Heating");
    expect(root().querySelector<HTMLInputElement>('#company-profile-phone-1')!.value).toBe(
      '(512) 555-0147',
    );
    expect(root().querySelector('app-screen-state')!.getAttribute('aria-busy')).toBeNull();
    expect(root().querySelector('.skeleton')).toBeNull();
  });

  it('shows "Couldn\'t load" with Try again when the profile fails, and Try again reads it again', async () => {
    await settle();
    response.error(new Error('offline'));
    await settle();

    expect(root().querySelector('app-load-error')?.textContent).toContain("Couldn't load.");
    expect(root().querySelector('app-banner')).toBeNull();
    expect(root().querySelector('form')).toBeNull();

    root().querySelector<HTMLButtonElement>('app-load-error button')!.click();
    await settle();
    expect(getProvider).toHaveBeenCalledTimes(2);

    answer(profile());
    await settle();
    expect(nameField()!.value).toBe("Frank's Heating");
  });

  it('shows the error when /api/me has no Provider, and Try again reads /api/me again', async () => {
    user.set(null);
    await settle();

    expect(root().querySelector('app-load-error')?.textContent).toContain("Couldn't load.");
    expect(root().querySelector('app-banner')).toBeNull();
    expect(getProvider).not.toHaveBeenCalled();

    root().querySelector<HTMLButtonElement>('app-load-error button')!.click();
    await settle();
    expect(reloadMe).toHaveBeenCalledOnce();

    meAnswer(ME);
    await settle();
    expect(getProvider).toHaveBeenCalledExactlyOnceWith(PROVIDER_ID);
  });

  it('stays on the skeleton while /api/me has not answered', async () => {
    loaded.set(false);
    user.set(null);
    await settle();
    await vi.advanceTimersByTimeAsync(SKELETON_DELAY_MS);
    fixture.detectChanges();

    expect(root().querySelectorAll('.skeleton app-skeleton')).toHaveLength(5);
    expect(root().querySelector('app-load-error')).toBeNull();
  });

  it('Reload on the conflict banner reads the profile again and rebuilds the form from the new one, and drops the draft only then', async () => {
    await settle();
    answer(profile());
    await settle();
    // The draft of an earlier visit and a typed value: both go when the new profile arrives, not before.
    drafts.save({
      version: 1,
      values: { businessName: 'Old draft', phone1: '', phone2: '', address: '', email: '' },
      logo: null,
    });
    nameField()!.value = 'Typed';
    nameField()!.dispatchEvent(new Event('input'));
    await settle();

    // The conflict banner comes from a failed save; here the form is asked to reload directly.
    const form = fixture.debugElement.query((el) => el.name === 'app-company-profile-form');
    form.componentInstance.reloadLatest();
    await settle();

    expect(getProvider).toHaveBeenCalledTimes(2);
    // The page keeps the form, with what was typed and the draft, while it reads again (the read may fail).
    expect(nameField()!.value).toBe('Typed');
    expect(drafts.restore(1)).not.toBeNull();

    answer(profile({ businessName: 'Changed elsewhere', version: 2 }));
    await settle();
    expect(nameField()!.value).toBe('Changed elsewhere');
    expect(drafts.restore(1)).toBeNull();
  });
});
