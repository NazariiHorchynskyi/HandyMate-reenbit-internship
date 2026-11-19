import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { AuthService } from '../../../auth/auth.service';
import { MorePage, MoreSection } from './more-page';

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

describe('MorePage', () => {
  beforeEach(() => {
    // The shell around /more reads GET /api/me; these tests leave that request unanswered (no banner).
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  describe('on /more', () => {
    let harness: RouterTestingHarness;

    beforeEach(async () => {
      signIn();
      harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/more');
    });

    afterEach(() => localStorage.clear());

    function page(): HTMLElement {
      return harness.routeNativeElement!.querySelector<HTMLElement>('app-more-page')!;
    }

    it('sets the page title to More', () => {
      expect(TestBed.inject(Title).getTitle()).toBe('More');
    });

    it('has no heading of its own: the title is in the screen header', () => {
      expect(page().querySelector('h1')).toBeNull();
    });

    it('shows the Settings group with Company profile, My Items, Tax and time zone, then Account, each a link', () => {
      expect(page().querySelector('h2')?.textContent).toBe('Settings');
      const rows = [...page().querySelectorAll('ul a')];
      expect(rows.map((row) => row.textContent?.trim())).toEqual([
        'Company profile',
        'My Items',
        'Tax and time zone',
        'Account',
      ]);
      expect(rows.map((row) => row.getAttribute('href'))).toEqual([
        '/more/company-profile',
        '/more/my-items',
        '/more/tax-and-time-zone',
        '/more/account',
      ]);
      expect(page().querySelector('.empty')).toBeNull();
    });

    it('opens Tax and time zone when its row is tapped', async () => {
      page().querySelector<HTMLAnchorElement>('a[href="/more/tax-and-time-zone"]')!.click();
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/more/tax-and-time-zone');
      expect(TestBed.inject(Title).getTitle()).toBe('Tax and time zone');
    });

    it('has no Sign out button: it is on the Account screen', () => {
      expect(page().querySelector('button')).toBeNull();
    });

    it('opens Company profile when its row is tapped, with the title and Back', async () => {
      page().querySelector<HTMLAnchorElement>('a[href="/more/company-profile"]')!.click();
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/more/company-profile');
      expect(TestBed.inject(Title).getTitle()).toBe('Company profile');
      const shell = harness.fixture.nativeElement as HTMLElement;
      expect(shell.querySelector('h1')?.textContent).toBe('Company profile');
      expect(shell.querySelector('button[aria-label="Back"]')).not.toBeNull();
      expect(shell.querySelector('app-company-profile-page')).not.toBeNull();
    });

    it('opens My Items when its row is tapped, with the title and Back', async () => {
      page().querySelector<HTMLAnchorElement>('a[href="/more/my-items"]')!.click();
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/more/my-items');
      expect(TestBed.inject(Title).getTitle()).toBe('My Items');
      const shell = harness.fixture.nativeElement as HTMLElement;
      expect(shell.querySelector('h1')?.textContent).toBe('My Items');
      expect(shell.querySelector('button[aria-label="Back"]')).not.toBeNull();
      expect(shell.querySelector('app-my-items-page')).not.toBeNull();
    });

    it('opens Account when its row is tapped', async () => {
      page().querySelector<HTMLAnchorElement>('a[href="/more/account"]')!.click();
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/more/account');
      expect(TestBed.inject(Title).getTitle()).toBe('Account');
    });
  });

  describe('with no rows', () => {
    it('has no list element, one sentence instead', () => {
      const fixture = TestBed.createComponent(MorePage);
      fixture.componentRef.setInput('sections', []);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;

      expect(host.querySelector('ul')).toBeNull();
      expect(host.querySelector('a')).toBeNull();
      expect(host.querySelector('.empty')?.textContent).toBe('Nothing here yet.');
    });
  });

  describe('with rows', () => {
    const SECTIONS: readonly MoreSection[] = [
      {
        heading: 'Settings',
        rows: [
          { label: 'Company profile', path: '/more/company-profile' },
          { label: 'Account', path: '/more/account' },
        ],
      },
    ];

    function render() {
      const fixture = TestBed.createComponent(MorePage);
      fixture.componentRef.setInput('sections', SECTIONS);
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    }

    it('shows the group heading and one link row for each item, with no empty sentence', () => {
      const host = render();

      expect(host.querySelector('h2')?.textContent).toBe('Settings');
      const rows = [...host.querySelectorAll('ul a')];
      expect(rows.map((row) => row.textContent?.trim())).toEqual(['Company profile', 'Account']);
      expect(rows.map((row) => row.getAttribute('href'))).toEqual([
        '/more/company-profile',
        '/more/account',
      ]);
      expect(host.querySelector('.empty')).toBeNull();
    });
  });
});
