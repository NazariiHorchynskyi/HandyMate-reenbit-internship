import { ErrorHandler, Signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../api/generated/api-client';
import { APP_BANNER_SOURCES, AppBanner } from '../shared/ui/banner/app-banner';
import { BannerOutlet } from '../shared/ui/banner/banner-outlet';
import { CurrentUserService } from './current-user.service';
import {
  EMAIL_UNVERIFIED_BANNER_ID,
  EMAIL_UNVERIFIED_BANNER_SOURCE,
} from './email-unverified-banner';

const API = 'http://api.test';
const ME_URL = `${API}/api/me`;
const RESEND_URL = `${API}/api/auth/resend-confirmation`;

function asBlob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)], { type: 'application/json' });
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('the email-unverified banner source', () => {
  let backend: HttpTestingController;
  const handleError = vi.fn();

  beforeEach(() => {
    handleError.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: ErrorHandler, useValue: { handleError } },
        // The same two providers as ProviderShell.
        CurrentUserService,
        EMAIL_UNVERIFIED_BANNER_SOURCE,
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function source(): Signal<AppBanner | null> {
    const sources = TestBed.inject(APP_BANNER_SOURCES);
    expect(sources.length).toBe(1);
    return sources[0];
  }

  async function answerMe(emailVerified: boolean): Promise<void> {
    await settle();
    backend.expectOne(ME_URL).flush(asBlob({ email: 'a@example.com', emailVerified }));
    await settle();
  }

  it('shows nothing while GET /api/me is loading', async () => {
    const banner = source();

    expect(banner()).toBeNull();

    await answerMe(false);
  });

  it('shows nothing when the email is verified', async () => {
    const banner = source();

    await answerMe(true);

    expect(banner()).toBeNull();
  });

  it('shows nothing when GET /api/me fails', async () => {
    const banner = source();
    await settle();

    backend.expectOne(ME_URL).flush(asBlob({}), { status: 500, statusText: 'Server Error' });
    await settle();

    expect(banner()).toBeNull();
  });

  it('shows "Confirm your email" with Resend confirmation when the email is not verified', async () => {
    const banner = source();

    await answerMe(false);

    expect(banner()).toMatchObject({
      id: EMAIL_UNVERIFIED_BANNER_ID,
      variant: 'info',
      message: 'Confirm your email to send documents.',
      action: { label: 'Resend confirmation' },
    });
  });

  describe('in the banner outlet', () => {
    async function render(): Promise<{
      host: HTMLElement;
      action: () => HTMLButtonElement | null;
    }> {
      const fixture = TestBed.createComponent(BannerOutlet);
      const host = fixture.nativeElement as HTMLElement;
      await answerMe(false);
      await fixture.whenStable();
      return { host, action: () => host.querySelector<HTMLButtonElement>('button.action') };
    }

    it('shows the sentence and the button', async () => {
      const { host, action } = await render();

      expect(host.textContent).toContain('Confirm your email');
      expect(action()?.textContent?.trim()).toBe('Resend confirmation');
    });

    it('resends with the click, reads GET /api/me again, and removes the banner once the email is verified', async () => {
      const { host, action } = await render();

      action()!.click();
      await settle();
      backend.expectOne(RESEND_URL).flush(null, { status: 202, statusText: 'Accepted' });
      await answerMe(true);
      TestBed.tick();

      expect(host.querySelector('app-banner')).toBeNull();
    });

    it('keeps the banner and stops being busy when the resend fails, and hands the error on', async () => {
      const { host, action } = await render();

      action()!.click();
      await settle();
      backend.expectOne(RESEND_URL).flush(asBlob({ code: 'rate_limit.exceeded' }), {
        status: 429,
        statusText: 'Too Many Requests',
      });
      await settle();
      TestBed.tick();

      expect(handleError).toHaveBeenCalledOnce();
      expect(host.querySelector('app-banner')).not.toBeNull();
      expect(action()?.disabled).toBe(false);
      backend.expectNone(ME_URL);
    });
  });
});
