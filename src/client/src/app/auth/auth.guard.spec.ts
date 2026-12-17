import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CanMatchFn, Route, Router, UrlSegment, UrlTree, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService, SIGN_IN_PATH } from './auth.service';
import { REFRESH_TOKEN_KEY } from './token-storage';

describe('authGuard', () => {
  let auth: {
    getValidAccessToken: ReturnType<typeof vi.fn>;
    hasRefreshToken: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    hasSessionEnded: ReturnType<typeof vi.fn>;
    signInUrlTree: ReturnType<typeof vi.fn>;
  };
  let signInTree: UrlTree;

  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    auth = {
      getValidAccessToken: vi.fn().mockReturnValue(null),
      hasRefreshToken: vi.fn().mockReturnValue(false),
      refresh: vi.fn(),
      hasSessionEnded: vi.fn().mockReturnValue(false),
      signInUrlTree: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    signInTree = new UrlTree();
    auth.signInUrlTree.mockReturnValue(signInTree);
  });

  function runGuard(): Promise<unknown> {
    return TestBed.runInInjectionContext(() =>
      Promise.resolve(authGuard({} as Route, [] as UrlSegment[], {} as Parameters<CanMatchFn>[2])),
    );
  }

  it('lets a user with a valid access token in without a refresh', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.getValidAccessToken.mockReturnValue('access');

    await expect(runGuard()).resolves.toBe(true);
    expect(auth.refresh).not.toHaveBeenCalled();
  });

  it('sends the user to P-01 when the refresh token is gone, even with a valid access token in memory', async () => {
    // Another tab signed out, and this tab missed the storage event (e.g. it was frozen in the background).
    auth.getValidAccessToken.mockReturnValue('access');

    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.refresh).not.toHaveBeenCalled();
  });

  it('refreshes when only a refresh token is stored (page reload), then lets the user in', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockResolvedValue(true);

    await expect(runGuard()).resolves.toBe(true);
    expect(auth.refresh).toHaveBeenCalledOnce();
  });

  it('sends the user to P-01 with the reason and the URL being opened when the refresh token is rejected', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockResolvedValue(false);
    auth.hasSessionEnded.mockReturnValue(true);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'getCurrentNavigation').mockReturnValue({
      extractedUrl: router.parseUrl('/more/company?tab=a'),
    } as ReturnType<Router['getCurrentNavigation']>);

    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.signInUrlTree).toHaveBeenCalledExactlyOnceWith('/more/company?tab=a', 'expired');
  });

  it('still gives the reason when the URL being opened is unknown', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockResolvedValue(false);
    auth.hasSessionEnded.mockReturnValue(true);

    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.signInUrlTree).toHaveBeenCalledExactlyOnceWith(null, 'expired');
  });

  it('sends the user to P-01 with the page but no message when the refresh token vanished because another tab signed out', async () => {
    // The refresh resolved false, but nobody wrote the "session ended" marker: not a rejection by the server.
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockResolvedValue(false);
    auth.hasSessionEnded.mockReturnValue(false);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'getCurrentNavigation').mockReturnValue({
      extractedUrl: router.parseUrl('/more'),
    } as ReturnType<Router['getCurrentNavigation']>);

    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.signInUrlTree).toHaveBeenCalledExactlyOnceWith('/more', null);
  });

  it('sends the user to P-01 with the page being opened, no message and no request, when there are no tokens', async () => {
    // A saved link, or a page opened after signing out: nothing expired, but the page is remembered.
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'getCurrentNavigation').mockReturnValue({
      extractedUrl: router.parseUrl('/more?x=1'),
    } as ReturnType<Router['getCurrentNavigation']>);

    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.refresh).not.toHaveBeenCalled();
    expect(auth.signInUrlTree).toHaveBeenCalledExactlyOnceWith('/more?x=1');
  });

  it('sends the user to plain P-01 when there are no tokens and the page being opened is unknown', async () => {
    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.signInUrlTree).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('lets the user in when the refresh fails on the network, keeping the session', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockRejectedValue(new Error('offline'));

    await expect(runGuard()).resolves.toBe(true);
    expect(auth.signInUrlTree).not.toHaveBeenCalled();
  });

  it('uses the real P-01 URL', () => {
    expect(SIGN_IN_PATH).toBe('/sign-in');
  });
});

describe('authGuard on a Job page (6.6-T1)', () => {
  const JOB_ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d';

  @Component({ template: '' })
  class EmptyPage {}

  beforeEach(() => {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'jobs/:id', canMatch: [authGuard], component: EmptyPage },
          { path: 'sign-in', component: EmptyPage },
        ]),
      ],
    });
  });

  afterEach(() => localStorage.removeItem(REFRESH_TOKEN_KEY));

  it('sends a signed-out Provider who opens /jobs/{id} from an email to sign-in with that Job as the way back, not Home', async () => {
    const router = TestBed.inject(Router);

    await router.navigateByUrl(`/jobs/${JOB_ID}`);

    expect(router.url).toBe(`/sign-in?returnUrl=%2Fjobs%2F${JOB_ID}`);
  });
});
