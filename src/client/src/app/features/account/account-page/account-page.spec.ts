import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_BASE_URL } from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { authInterceptor } from '../../../auth/auth.interceptor';
import { AuthService, WEB_LOCKS } from '../../../auth/auth.service';
import { CurrentUserService } from '../../../auth/current-user.service';
import { REFRESH_TOKEN_KEY } from '../../../auth/token-storage';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { answerHasNew } from '../../../shared/notifications/notification-dot.testing';
import { AccountPage } from './account-page';

const API = 'http://api.test';
const ME_URL = `${API}/api/me`;
const SIGN_OUT_URL = `${API}/api/auth/sign-out`;
const CHANGE_PASSWORD_URL = `${API}/api/auth/change-password`;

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
        providers: [
          { provide: AuthService, useValue: { signOut } },
          { provide: CurrentUserService, useValue: { user: signal(null) } },
          ToastService,
        ],
      });
    });

    function render() {
      const fixture = TestBed.createComponent(AccountPage);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      const button = host.querySelector<HTMLButtonElement>('button.sign-out')!;
      return { fixture, host, button };
    }

    it('is the last control on the page, under the Change password card, with no heading of its own', () => {
      const { host, button } = render();

      // Every control of P-26, in order: nothing else (no way to change the email, M30 D8).
      const controls = Array.from(
        host.querySelectorAll<HTMLElement>('button, a, input, select, textarea'),
      ).map((control) => control.id || control.getAttribute('name') || control.textContent?.trim());
      expect(controls).toEqual([
        'username',
        'change-password-current',
        'Show password',
        'change-password-new',
        'Show password',
        'change-password-confirm',
        'Show password',
        'Change password',
        'Sign out',
      ]);
      expect(controls.at(-1)).toBe(button.textContent?.trim());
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

  describe('the Email card', () => {
    it('shows the sign-in email read-only, with no way to change it', () => {
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthService, useValue: { signOut: vi.fn() } },
          {
            provide: CurrentUserService,
            useValue: { user: signal({ email: 'owner@example.com', emailVerified: true }) },
          },
          ToastService,
        ],
      });
      const fixture = TestBed.createComponent(AccountPage);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;

      const card = host.querySelector('section[aria-labelledby="account-email-label"]')!;
      expect(card.querySelector('#account-email-label')?.textContent?.trim()).toBe('Email');
      expect(card.querySelector('#account-email')?.textContent?.trim()).toBe('owner@example.com');
      // Text, not a field: nothing to edit.
      expect(card.querySelector('input, textarea, button')).toBeNull();
      expect(host.textContent).not.toMatch(/change (your )?email/i);
    });

    it('is empty while the user is not loaded', () => {
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthService, useValue: { signOut: vi.fn() } },
          { provide: CurrentUserService, useValue: { user: signal(null) } },
          ToastService,
        ],
      });
      const fixture = TestBed.createComponent(AccountPage);
      fixture.detectChanges();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector('#account-email')?.textContent?.trim(),
      ).toBe('');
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
      // The shell's bell reads `has-new` on each navigation (6.7-T2); these specs don't look at it.
      answerHasNew(backend);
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

    it('opens Account with its title, ‹ More and the Sign out button', async () => {
      const button = await openAccount();

      expect(TestBed.inject(Title).getTitle()).toBe('Account');
      expect(query('app-screen-header h1')?.textContent?.trim()).toBe('Account');
      expect(button.textContent?.trim()).toBe('Sign out');

      // Opened directly, so Back goes to the More tab (1.6-T1).
      query<HTMLButtonElement>('app-screen-header button[aria-label="Back to More"]')!.click();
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

    /** Types into one of the password fields of the Change password card. */
    function type(inputId: string, value: string): void {
      const input = query<HTMLInputElement>(`#${inputId}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }

    it('shows the email from GET /api/me read-only, then Change password, then Sign out', async () => {
      await openAccount();

      expect(query('#account-email')?.textContent?.trim()).toBe('a@example.com');
      const page = query('app-account-page')!;
      const order = Array.from(
        page.querySelectorAll('#account-email, app-change-password-form, button.sign-out'),
      );
      expect(order.map((element) => element.id || element.localName || element.className)).toEqual([
        'account-email',
        'app-change-password-form',
        'button',
      ]);
    });

    it('changes the password with the access token, stores the new session and shows "Saved."', async () => {
      await openAccount();

      type('change-password-current', 'Password1');
      type('change-password-new', 'NewPassword2');
      type('change-password-confirm', 'NewPassword2');
      harness.detectChanges();
      query<HTMLButtonElement>('app-change-password-form button[type="submit"]')!.click();
      await settle();

      const request = backend.expectOne(CHANGE_PASSWORD_URL);
      expect(request.request.method).toBe('POST');
      expect(request.request.headers.get('Authorization')).toBe('Bearer access');
      expect(JSON.parse(request.request.body as string)).toEqual({
        currentPassword: 'Password1',
        newPassword: 'NewPassword2',
      });
      const hour = 60 * 60 * 1000;
      request.flush(
        new Blob(
          [
            JSON.stringify({
              accessToken: 'access-new',
              accessTokenExpiresAt: new Date(Date.now() + hour).toISOString(),
              refreshToken: 'refresh-new',
              refreshTokenExpiresAt: new Date(Date.now() + 7 * 24 * hour).toISOString(),
            }),
          ],
          { type: 'application/json' },
        ),
      );
      await settle();
      harness.detectChanges();

      expect(url()).toBe('/more/account');
      expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-new');
      expect(TestBed.inject(AuthService).getValidAccessToken()).toBe('access-new');
      expect(query('app-toast-outlet')?.textContent?.trim()).toBe('Saved.');
      for (const id of [
        'change-password-current',
        'change-password-new',
        'change-password-confirm',
      ]) {
        expect(query<HTMLInputElement>(`#${id}`)?.value).toBe('');
      }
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
