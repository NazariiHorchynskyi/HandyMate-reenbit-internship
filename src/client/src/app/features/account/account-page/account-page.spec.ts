import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL } from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { authInterceptor } from '../../../auth/auth.interceptor';
import { AuthService, WEB_LOCKS } from '../../../auth/auth.service';
import { REFRESH_TOKEN_KEY } from '../../../auth/token-storage';
import { AccountPage } from './account-page';

const API = 'http://api.test';
const ME_URL = `${API}/api/me`;
const SIGN_OUT_URL = `${API}/api/auth/sign-out`;

/** A signed-in user: the screens of the shell are behind the auth guard (1.3-T2). */
function signIn(): void {
  const hour = 60 * 60 * 1000;
  TestBed.inject(AuthService).setSession({
    accessToken: 'access',
    accessTokenExpiresAt: new Date(Date.now() + hour).toISOString(),
    refreshToken: 'refresh',
    refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * hour).toISOString(),
  });
}

/** Lets promises and the generated client's blob reading run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('AccountPage', () => {
  describe('the Sign out button', () => {
    let signOut: ReturnType<typeof vi.fn>;
    let finishSignOut: () => void;

    beforeEach(() => {
      signOut = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finishSignOut = resolve;
          }),
      );
      TestBed.configureTestingModule({
        providers: [{ provide: AuthService, useValue: { signOut } }],
      });
    });

    function render() {
      const fixture = TestBed.createComponent(AccountPage);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      const button = host.querySelector<HTMLButtonElement>('button.sign-out')!;
      return { fixture, host, button };
    }

    it('is the only control on the page, with no heading of its own', () => {
      const { host, button } = render();

      expect(host.querySelectorAll('button, a, input').length).toBe(1);
      expect(host.querySelector('h1')).toBeNull();
      expect(button.textContent?.trim()).toBe('Sign out');
      expect(button.type).toBe('button');
      expect(button.disabled).toBe(false);
      expect(button.getAttribute('aria-busy')).toBeNull();
      expect(button.querySelector('app-spinner')).toBeNull();
    });

    it('signs out once when tapped', () => {
      const { button } = render();

      button.click();

      expect(signOut).toHaveBeenCalledOnce();
    });

    it('is disabled and busy with a spinner while signing out; a second tap does nothing', async () => {
      const { fixture, button } = render();

      button.click();
      await fixture.whenStable();
      expect(button.disabled).toBe(true);
      expect(button.getAttribute('aria-busy')).toBe('true');
      expect(button.querySelector('app-spinner')).not.toBeNull();

      button.click();
      button.dispatchEvent(new MouseEvent('click'));
      expect(signOut).toHaveBeenCalledOnce();
    });

    it('is enabled again if the page is still open when signing out ends', async () => {
      const { fixture, button } = render();

      button.click();
      await fixture.whenStable();
      finishSignOut();
      // Let the component's `await` continue, then render.
      await new Promise((resolve) => setTimeout(resolve, 0));
      await fixture.whenStable();

      expect(button.disabled).toBe(false);
      expect(button.getAttribute('aria-busy')).toBeNull();
    });
  });

  describe('in the app', () => {
    let harness: RouterTestingHarness;
    let backend: HttpTestingController;

    beforeEach(async () => {
      localStorage.clear();
      TestBed.configureTestingModule({
        providers: [
          provideRouter(routes),
          provideHttpClient(withInterceptors([authInterceptor])),
          provideHttpClientTesting(),
          { provide: API_BASE_URL, useValue: API },
          { provide: WEB_LOCKS, useValue: null },
        ],
      });
      backend = TestBed.inject(HttpTestingController);
      harness = await RouterTestingHarness.create();
    });

    afterEach(() => {
      backend.verify();
      localStorage.clear();
    });

    function url(): string {
      return TestBed.inject(Router).url;
    }

    function query<T extends Element = Element>(selector: string): T | null {
      return harness.routeNativeElement?.querySelector<T>(selector) ?? null;
    }

    /** Lets the sign-out finish and P-01 (a lazy route) open. */
    async function afterSignOut(): Promise<void> {
      await settle();
      await harness.fixture.whenStable();
    }

    /** The "session expired" message of P-01. */
    function expiredBanner(): Element | null {
      return query('app-banner.form-message');
    }

    /** Opens /more/account signed in, and answers the GET /api/me of the shell. */
    async function openAccount(): Promise<HTMLButtonElement> {
      signIn();
      await harness.navigateByUrl('/more/account');
      await settle();
      for (const request of backend.match(ME_URL)) {
        request.flush(
          new Blob([JSON.stringify({ email: 'a@example.com', emailVerified: true })], {
            type: 'application/json',
          }),
        );
      }
      await settle();
      harness.detectChanges();
      return query<HTMLButtonElement>('app-account-page button.sign-out')!;
    }

    it('opens Account with its title, Back to More and the Sign out button', async () => {
      const button = await openAccount();

      expect(TestBed.inject(Title).getTitle()).toBe('Account');
      expect(query('app-screen-header h1')?.textContent?.trim()).toBe('Account');
      expect(button.textContent?.trim()).toBe('Sign out');

      // Opened directly, so Back goes to the More tab (1.6-T1).
      query<HTMLButtonElement>('app-screen-header button[aria-label="Back"]')!.click();
      await settle();
      expect(url()).toBe('/more');
    });

    it('signs out on this device and opens P-01 with no message', async () => {
      const button = await openAccount();

      button.click();
      await settle();
      harness.detectChanges();
      expect(button.disabled).toBe(true);
      expect(button.getAttribute('aria-busy')).toBe('true');
      const request = backend.expectOne(SIGN_OUT_URL);
      expect(request.request.method).toBe('POST');
      expect(JSON.parse(request.request.body as string)).toEqual({ refreshToken: 'refresh' });
      request.flush(null, { status: 204, statusText: 'No Content' });
      await afterSignOut();

      expect(url()).toBe('/sign-in');
      expect(harness.routeNativeElement?.localName).toBe('app-sign-in-page');
      expect(expiredBanner()).toBeNull();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    });

    it('signs out on this device anyway when the server fails', async () => {
      const button = await openAccount();

      button.click();
      await settle();
      backend.expectOne(SIGN_OUT_URL).flush(new Blob(['{}'], { type: 'application/json' }), {
        status: 500,
        statusText: 'Server Error',
      });
      await afterSignOut();

      expect(url()).toBe('/sign-in');
      expect(expiredBanner()).toBeNull();
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    });

    it('does not open Account again after Sign out: the guard opens P-01', async () => {
      const button = await openAccount();
      button.click();
      await settle();
      backend.expectOne(SIGN_OUT_URL).flush(null, { status: 204, statusText: 'No Content' });
      await afterSignOut();

      await harness.navigateByUrl('/more/account');

      expect(url()).toBe('/sign-in?returnUrl=%2Fmore%2Faccount');
      expect(query('app-account-page')).toBeNull();
    });

    it('without a session, opens P-01 with Account as the way back and no message', async () => {
      await harness.navigateByUrl('/more/account');

      expect(url()).toBe('/sign-in?returnUrl=%2Fmore%2Faccount');
      expect(harness.routeNativeElement?.localName).toBe('app-sign-in-page');
      expect(expiredBanner()).toBeNull();
      backend.expectNone(ME_URL);
    });
  });
});
