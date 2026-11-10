import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AuthService } from '../../auth/auth.service';
import { APP_BANNER_SOURCES, AppBanner } from '../../shared/ui/banner/app-banner';
import { signal } from '@angular/core';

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

describe('ProviderShell', () => {
  let harness: RouterTestingHarness;

  const banner = signal<AppBanner | null>(null);

  beforeEach(async () => {
    banner.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: APP_BANNER_SOURCES, multi: true, useValue: banner.asReadonly() },
      ],
    });
    signIn();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => localStorage.clear());

  function query(selector: string): Element | null {
    return harness.routeNativeElement?.querySelector(selector) ?? null;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  it('sends / to the first existing tab, which is More for now', async () => {
    await harness.navigateByUrl('/');

    expect(url()).toBe('/more');
    expect(harness.routeNativeElement?.localName).toBe('app-provider-shell');
  });

  it('shows the navigation with only the More tab, active, on /more', async () => {
    await harness.navigateByUrl('/more');

    const links = [...(harness.routeNativeElement?.querySelectorAll('app-main-nav a') ?? [])];
    expect(links.map((link) => link.textContent?.trim())).toEqual(['More']);
    expect(links[0].getAttribute('aria-current')).toBe('page');
  });

  it('does not show the navigation on the sign-up page', async () => {
    // Sign-up is for signed-out users: with a session, guestGuard sends the user to the first tab (1.3-T3).
    TestBed.inject(AuthService).clear();
    await harness.navigateByUrl('/sign-up');

    expect(query('app-main-nav')).toBeNull();
    expect(query('nav')).toBeNull();
  });

  it('puts the navigation first in the DOM, so the focus order follows desktop reading order', async () => {
    await harness.navigateByUrl('/more');

    const children = [...(harness.routeNativeElement?.children ?? [])].map((c) => c.localName);
    expect(children).toEqual(['app-main-nav', 'main']);
  });

  it('shows the app-wide banners above the screen, inside the shell', async () => {
    banner.set({ id: 'x', variant: 'info', message: 'Confirm your email.', priority: 1 });
    await harness.navigateByUrl('/more');
    harness.detectChanges();

    const content = query('main')?.children;
    expect([...(content ?? [])].map((c) => c.localName).slice(0, 2)).toEqual([
      'app-banner-outlet',
      'router-outlet',
    ]);
    expect(query('app-banner-outlet')?.textContent).toContain('Confirm your email.');
  });

  it('does not show the app-wide banners on the sign-up page', async () => {
    banner.set({ id: 'x', variant: 'info', message: 'Confirm your email.', priority: 1 });
    TestBed.inject(AuthService).clear();
    await harness.navigateByUrl('/sign-up');

    expect(query('app-banner-outlet')).toBeNull();
  });
});
