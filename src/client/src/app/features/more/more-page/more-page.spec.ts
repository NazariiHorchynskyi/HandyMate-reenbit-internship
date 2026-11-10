import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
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

    it('sets the page title to More', () => {
      expect(TestBed.inject(Title).getTitle()).toBe('More');
    });

    it('shows one heading, More', () => {
      const headings = harness.routeNativeElement?.querySelectorAll('h1');

      expect(headings?.length).toBe(1);
      expect(headings?.[0].textContent).toBe('More');
    });

    it('has an empty list: no rows and no list element, one sentence instead', () => {
      const host = harness.routeNativeElement as HTMLElement;

      expect(host.querySelector('app-more-page ul')).toBeNull();
      expect(host.querySelector('app-more-page a')).toBeNull();
      expect(host.querySelector('app-more-page .empty')?.textContent).toBe('Nothing here yet.');
    });
  });

  describe('Sign out', () => {
    let signOut: ReturnType<typeof vi.fn>;
    let finishSignOut: () => void;

    beforeEach(() => {
      signOut = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finishSignOut = resolve;
          }),
      );
      TestBed.overrideProvider(AuthService, { useValue: { signOut } });
    });

    function render() {
      const fixture = TestBed.createComponent(MorePage);
      fixture.detectChanges();
      const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        'button.sign-out',
      )!;
      return { fixture, button };
    }

    it('has a Sign out button', () => {
      const { button } = render();

      expect(button.textContent?.trim()).toBe('Sign out');
      expect(button.type).toBe('button');
      expect(button.disabled).toBe(false);
    });

    it('signs out when the button is clicked', () => {
      const { button } = render();

      button.click();

      expect(signOut).toHaveBeenCalledOnce();
    });

    it('disables the button while signing out, and enables it again if the page is still open', async () => {
      const { fixture, button } = render();

      button.click();
      await fixture.whenStable();
      expect(button.disabled).toBe(true);
      expect(button.getAttribute('aria-busy')).toBe('true');
      button.click();
      expect(signOut).toHaveBeenCalledOnce();

      finishSignOut();
      // Let the component's `await` continue, then render.
      await new Promise((resolve) => setTimeout(resolve, 0));
      await fixture.whenStable();
      expect(button.disabled).toBe(false);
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
