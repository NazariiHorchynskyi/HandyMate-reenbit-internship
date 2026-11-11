import { TestBed } from '@angular/core/testing';
import { CanMatchFn, Route, UrlSegment, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { guestGuard } from './guest.guard';

describe('guestGuard', () => {
  let auth: {
    hasRefreshToken: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    auth = { hasRefreshToken: vi.fn().mockReturnValue(false), refresh: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
  });

  function runGuard(): unknown {
    return TestBed.runInInjectionContext(() =>
      guestGuard({} as Route, [] as UrlSegment[], {} as Parameters<CanMatchFn>[2]),
    );
  }

  it('opens the page for a signed-out user', () => {
    expect(runGuard()).toBe(true);
  });

  it('sends a user with a stored session to / without a request', () => {
    auth.hasRefreshToken.mockReturnValue(true);

    const result = runGuard();

    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/');
    expect(auth.refresh).not.toHaveBeenCalled();
  });
});
