import { TestBed } from '@angular/core/testing';
import { CanMatchFn, Route, UrlSegment, UrlTree, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService, SIGN_IN_PATH } from './auth.service';

describe('authGuard', () => {
  let auth: {
    getValidAccessToken: ReturnType<typeof vi.fn>;
    hasRefreshToken: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    signInUrlTree: ReturnType<typeof vi.fn>;
  };
  let signInTree: UrlTree;

  beforeEach(() => {
    auth = {
      getValidAccessToken: vi.fn().mockReturnValue(null),
      hasRefreshToken: vi.fn().mockReturnValue(false),
      refresh: vi.fn(),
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

  it('sends the user to P-01 when the refresh token is rejected', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockResolvedValue(false);

    await expect(runGuard()).resolves.toBe(signInTree);
  });

  it('sends the user to P-01 without a request when there are no tokens', async () => {
    await expect(runGuard()).resolves.toBe(signInTree);
    expect(auth.refresh).not.toHaveBeenCalled();
  });

  it('lets the user in when the refresh fails on the network, keeping the session', async () => {
    auth.hasRefreshToken.mockReturnValue(true);
    auth.refresh.mockRejectedValue(new Error('offline'));

    await expect(runGuard()).resolves.toBe(true);
  });

  it('uses the real P-01 URL', () => {
    expect(SIGN_IN_PATH).toBe('/sign-in');
  });
});
