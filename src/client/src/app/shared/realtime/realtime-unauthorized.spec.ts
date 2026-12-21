import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../api/generated/api-client';
import { AuthService } from '../../auth/auth.service';
import { REALTIME_CONNECTION, createSignalRConnection } from './realtime-connection';
import { RealtimeService } from './realtime.service';

/*
 * A 401 on negotiate with the real SignalR library (the other specs use a stand-in): the library's own error carries no
 * status, so only this shows that the service hears of the 401. `fetch` is replaced: no request leaves the test.
 */

/** How long a spec waits for the real SignalR library to load and send its requests. */
const LIBRARY_LOAD_WAIT_MS = 10_000;

describe('RealtimeService with the real SignalR, negotiate answering 401', () => {
  const { release } = (globalThis as unknown as { process: { release: object } }).process;
  const nodeName = Object.getOwnPropertyDescriptor(release, 'name')!;

  beforeEach(() => {
    // SignalR then takes the browser's `fetch`, as in the app, and not its Node-only packages.
    Object.defineProperty(release, 'name', { ...nodeName, value: 'browser' });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  });

  afterEach(() => {
    Object.defineProperty(release, 'name', nodeName);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(['Unauthorized', ''])(
    'refreshes once and starts once more with the new token (status text "%s")',
    async (statusText) => {
      const sent: (string | undefined)[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: { headers: Record<string, string> }) => {
          sent.push(init.headers['Authorization']);
          return new Response('', { status: 401, statusText });
        }),
      );
      let token = 'access-a';
      const auth = {
        getValidAccessToken: () => token,
        getLatestAccessToken: () => token,
        refresh: vi.fn(async () => {
          token = 'access-b';
          return true;
        }),
        redirectToSignIn: vi.fn(async () => undefined),
      };
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          RealtimeService,
          { provide: REALTIME_CONNECTION, useValue: createSignalRConnection },
          { provide: API_BASE_URL, useValue: 'http://api.test' },
          { provide: AuthService, useValue: auth },
        ],
      });

      const service = TestBed.inject(RealtimeService);

      // The real library loads by a dynamic import(): under a busy run that takes longer than waitFor's 1 s default.
      await vi.waitFor(() => expect(sent).toEqual(['Bearer access-a', 'Bearer access-b']), {
        timeout: LIBRARY_LOAD_WAIT_MS,
      });
      expect(auth.refresh).toHaveBeenCalledTimes(1);
      expect(service.connected()).toBe(false);
    },
  );
});
