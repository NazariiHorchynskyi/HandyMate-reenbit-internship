import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../api/generated/api-client';
import { AuthService } from '../../auth/auth.service';
import { DocumentChangedEvent, NotificationCreatedEvent } from './realtime-contract';
import { REALTIME_HIDDEN_STOP_MS, REALTIME_SEEN_IDS, RealtimeService } from './realtime.service';
import {
  FakeRealtime,
  UNAUTHORIZED,
  documentChanged,
  emitDocumentChanged,
  notificationCreated,
  provideFakeRealtime,
} from './realtime.testing';

/*
 * The live updates connection of the Provider's app (Design Note live updates T2, section 2 and decisions A2, 7 to 11):
 * the hub of T1 while the app is visible, stopped 30 s after it is hidden, started again on return, after a `pageshow`
 * from the back/forward cache and, once the automatic delays gave up, on the next navigation to another screen. The
 * connection is a stand-in (`realtime.testing.ts`); fake time; the visibility is the document's.
 */

@Component({
  selector: 'app-screen',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Screen {}

const API = 'http://api.test';

/** A promise the spec settles. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

describe('RealtimeService', () => {
  let fake: FakeRealtime;
  let auth: {
    getValidAccessToken: ReturnType<typeof vi.fn<() => string | null>>;
    refresh: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
    getLatestAccessToken: ReturnType<typeof vi.fn<() => string | null>>;
    redirectToSignIn: ReturnType<typeof vi.fn<() => Promise<void>>>;
  };
  let events: NotificationCreatedEvent[];
  let catchUps: number;

  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility('visible', false);
    fake = new FakeRealtime();
    auth = {
      getValidAccessToken: vi.fn(() => 'access-a'),
      refresh: vi.fn(async () => true),
      getLatestAccessToken: vi.fn(() => 'access-b'),
      redirectToSignIn: vi.fn(async () => undefined),
    };
    events = [];
    catchUps = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  /** Creates the service as the shell does, and listens to what it sends. */
  async function create(): Promise<RealtimeService> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'a', component: Screen },
          { path: 'b', component: Screen },
        ]),
        RealtimeService,
        provideFakeRealtime(fake),
        { provide: API_BASE_URL, useValue: API },
        { provide: AuthService, useValue: auth },
      ],
    });
    const service = TestBed.inject(RealtimeService);
    service.notifications$.subscribe((event) => events.push(event));
    service.catchUp$.subscribe(() => catchUps++);
    await vi.advanceTimersByTimeAsync(0);
    return service;
  }

  /** The document turns `state`, with the event the browser sends when it changes (not for the first value). */
  function setVisibility(state: 'visible' | 'hidden', notify = true): void {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    if (notify) {
      document.dispatchEvent(new Event('visibilitychange'));
    }
  }

  async function navigate(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    await vi.advanceTimersByTimeAsync(0);
  }

  describe('starting', () => {
    it('connects to the Provider hub at once while the app is visible, past the service worker, with the token', async () => {
      const service = await create();

      expect(fake.connections).toHaveLength(1);
      expect(fake.connection.url).toBe(`${API}/hubs/provider?ngsw-bypass=true`);
      expect(fake.connection.startCalls).toHaveLength(1);
      expect(fake.connection.tokens).toEqual(['access-a']);
      expect(service.connected()).toBe(true);
      expect(catchUps, 'an answer may have come before the first connect').toBe(1);
    });

    it('connects nothing while the app opens hidden, and connects when it turns visible', async () => {
      setVisibility('hidden', false);
      const service = await create();
      await vi.advanceTimersByTimeAsync(5 * 60_000);

      expect(fake.connections).toHaveLength(0);
      expect(service.connected()).toBe(false);

      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);

      expect(fake.connection.startCalls).toHaveLength(1);
      expect(service.connected()).toBe(true);
      expect(catchUps).toBe(1);
    });

    it('starts once for the shell and its first navigation together', async () => {
      await create();
      await navigate('/a');
      await navigate('/b');

      expect(fake.connections).toHaveLength(1);
      expect(fake.connection.startCalls).toHaveLength(1);
    });
  });

  describe('hidden and visible', () => {
    it(`stays connected for ${REALTIME_HIDDEN_STOP_MS / 1000} s after the app is hidden, then stops`, async () => {
      expect(REALTIME_HIDDEN_STOP_MS).toBe(30_000);
      const service = await create();

      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(29_000);
      expect(fake.connection.stopCalls).toBe(0);
      expect(service.connected()).toBe(true);

      await vi.advanceTimersByTimeAsync(2_000);
      expect(fake.connection.stopCalls).toBe(1);
      expect(service.connected()).toBe(false);
    });

    it('keeps the connection when the app is visible again before the 30 s end', async () => {
      const service = await create();

      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(20_000);
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(5 * 60_000);

      expect(fake.connection.stopCalls).toBe(0);
      expect(fake.connection.startCalls).toHaveLength(1);
      expect(service.connected()).toBe(true);
      expect(catchUps, 'the first start only').toBe(1);
    });

    it('starts again when the app is visible after a stop, and says so on catchUp$', async () => {
      const service = await create();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);

      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);

      expect(fake.connections, 'the same connection').toHaveLength(1);
      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
      expect(catchUps).toBe(2);
    });

    it('starts again on a pageshow from the back/forward cache, and not on a plain one', async () => {
      const service = await create();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);
      // The page comes back from the cache: visible, with no visibilitychange.
      setVisibility('visible', false);

      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
      await vi.advanceTimersByTimeAsync(0);
      expect(fake.connection.startCalls).toHaveLength(1);

      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      await vi.advanceTimersByTimeAsync(0);
      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
      expect(catchUps).toBe(2);
    });

    it('a pageshow while hidden keeps the 30 s stop', async () => {
      await create();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(10_000);

      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      await vi.advanceTimersByTimeAsync(21_000);

      expect(fake.connection.stopCalls).toBe(1);
      expect(fake.connection.state).toBe('Disconnected');
    });

    it('back before the library has loaded: the stop of the hidden time does not break the start', async () => {
      const load = deferred<void>();
      const factory = fake.factory;
      const slow: typeof factory = async (url, options) => {
        await load.promise;
        return factory(url, options);
      };
      Object.assign(fake, { factory: slow });
      const service = await create();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);
      setVisibility('visible');

      load.resolve();
      await vi.advanceTimersByTimeAsync(0);

      expect(fake.connection.startCalls).toHaveLength(1);
      expect(fake.connection.stopCalls).toBe(0);
      expect(service.connected()).toBe(true);
    });

    it('back while a start broken by the stop is still ending: one more start follows it', async () => {
      const refresh = deferred<boolean>();
      auth.getValidAccessToken.mockReturnValue(null);
      auth.refresh.mockReturnValueOnce(refresh.promise);
      const service = await create();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);
      expect(fake.connection.startCalls).toHaveLength(1);

      refresh.resolve(true);
      await vi.advanceTimersByTimeAsync(0);

      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
    });

    it('a start asked for during a stop follows it, also when SignalR calls no onclose', async () => {
      const service = await create();
      const connection = fake.connection;
      const stopped = deferred<void>();
      vi.spyOn(connection, 'stop').mockImplementation(async () => {
        connection.state = 'Disconnecting';
        await stopped.promise;
        connection.state = 'Disconnected';
      });
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);
      expect(connection.startCalls).toHaveLength(1);

      stopped.resolve();
      await vi.advanceTimersByTimeAsync(0);

      expect(connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
    });

    it('starts again after a stop that was still on its way when the app came back', async () => {
      const service = await create();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);
      // The stop has not ended yet when the app is visible again.
      const connection = fake.connection;
      connection.state = 'Disconnecting';
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);
      expect(connection.startCalls).toHaveLength(1);

      connection.giveUp();
      await vi.advanceTimersByTimeAsync(0);

      expect(connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
    });
  });

  describe('a drop', () => {
    it('is not connected while reconnecting, and connected again, with catchUp$, after the reconnect', async () => {
      const service = await create();

      fake.connection.drop();
      expect(service.connected()).toBe(false);

      fake.connection.reconnect();
      expect(service.connected()).toBe(true);
      expect(catchUps).toBe(2);
    });

    it('a 401 on a reconnect try gets one refresh before the next try, and no second one', async () => {
      const service = await create();
      const connection = fake.connection;
      connection.drop();
      connection.startErrors.push(UNAUTHORIZED);

      await connection.tryReconnect();
      expect(auth.refresh).not.toHaveBeenCalled();
      await connection.tryReconnect();

      expect(auth.refresh).toHaveBeenCalledTimes(1);
      expect(connection.tokens).toEqual(['access-a', 'access-a', 'access-b']);
      expect(service.connected()).toBe(true);
    });

    it('a 401 also to the refreshed token of a reconnect asks for no other refresh', async () => {
      await create();
      auth.refresh.mockImplementation(async () => {
        auth.getValidAccessToken.mockReturnValue('access-b');
        return true;
      });
      const connection = fake.connection;
      connection.drop();
      connection.startErrors.push(UNAUTHORIZED, UNAUTHORIZED);

      for (let i = 0; i < 4; i++) {
        await connection.tryReconnect();
      }

      expect(auth.refresh).toHaveBeenCalledTimes(1);
      expect(connection.tokens.slice(0, 3)).toEqual(['access-a', 'access-a', 'access-b']);
      expect(connection.tokens.slice(3).every((token) => token instanceof Error)).toBe(true);
    });

    it('after the automatic delays gave up, starts again on the next navigation to another screen', async () => {
      const service = await create();
      await navigate('/a');
      fake.connection.drop();
      fake.connection.giveUp();
      expect(service.connected()).toBe(false);
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(fake.connection.startCalls, 'no loop of its own').toHaveLength(1);

      await navigate('/a?q=duct');
      expect(fake.connection.startCalls, 'the same screen is no trigger').toHaveLength(1);

      await navigate('/b');
      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
      expect(catchUps).toBe(2);
    });

    it('after the automatic delays gave up, starts again when the app turns visible', async () => {
      const service = await create();
      fake.connection.giveUp();
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(1_000);

      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);

      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
    });
  });

  describe('a failed start', () => {
    it('tries once per trigger: no loop, and again on the next navigation', async () => {
      setVisibility('hidden', false);
      const service = await create();
      setVisibility('visible', false);
      await navigate('/a');
      const connection = fake.connection;
      expect(connection.startCalls).toHaveLength(1);
      connection.startErrors.push(new Error('Failed to start.'));
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(31_000);
      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);

      expect(connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(false);
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(connection.startCalls, 'no retry loop').toHaveLength(2);

      await navigate('/b');
      expect(connection.startCalls).toHaveLength(3);
      expect(service.connected()).toBe(true);
    });

    it('after a failed first start, a later start that works says so on catchUp$, so the gap is read', async () => {
      fake.startErrors.push(new Error('Failed to start.'));
      const service = await create();
      expect(service.connected()).toBe(false);
      expect(catchUps).toBe(0);

      await navigate('/a');

      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
      expect(catchUps).toBe(1);
    });

    it('a 401 on the start gets one refresh and one more start in the same trigger, with the new token', async () => {
      fake.startErrors.push(UNAUTHORIZED);
      auth.refresh.mockImplementation(async () => {
        auth.getValidAccessToken.mockReturnValue('access-b');
        return true;
      });
      const service = await create();

      expect(auth.refresh).toHaveBeenCalledTimes(1);
      expect(fake.connection.startCalls).toHaveLength(2);
      expect(fake.connection.tokens).toEqual(['access-a', 'access-b']);
      expect(service.connected()).toBe(true);
      expect(auth.redirectToSignIn).not.toHaveBeenCalled();
    });

    it('a 401 again after the refresh fails the start: no loop', async () => {
      fake.startErrors.push(UNAUTHORIZED, UNAUTHORIZED);
      const service = await create();
      await vi.advanceTimersByTimeAsync(10 * 60_000);

      expect(auth.refresh).toHaveBeenCalledTimes(1);
      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(false);
    });

    it('a 401 while the app is hidden starts nothing more until it is visible', async () => {
      const token = deferred<boolean>();
      auth.getValidAccessToken.mockReturnValueOnce(null);
      auth.refresh.mockReturnValueOnce(token.promise);
      fake.startErrors.push(UNAUTHORIZED);
      const service = await create();
      setVisibility('hidden');
      token.resolve(true);
      await vi.advanceTimersByTimeAsync(0);

      expect(fake.connection.startCalls).toHaveLength(1);
      expect(service.connected()).toBe(false);

      setVisibility('visible');
      await vi.advanceTimersByTimeAsync(0);
      expect(fake.connection.startCalls).toHaveLength(2);
      expect(service.connected()).toBe(true);
    });

    it('a 401 whose refresh fails opens sign-in and starts nothing more', async () => {
      fake.startErrors.push(UNAUTHORIZED);
      auth.refresh.mockResolvedValue(false);
      const service = await create();
      await vi.advanceTimersByTimeAsync(10 * 60_000);

      expect(auth.redirectToSignIn).toHaveBeenCalledTimes(1);
      expect(fake.connection.tokens, 'no second token is sent').toEqual([
        'access-a',
        expect.any(Error),
      ]);
      expect(service.connected()).toBe(false);
    });

    it('another failure than a 401 gets no refresh', async () => {
      fake.startErrors.push(new Error('500'));
      const service = await create();

      expect(auth.refresh).not.toHaveBeenCalled();
      expect(fake.connection.startCalls).toHaveLength(1);
      expect(service.connected()).toBe(false);
    });

    it('asks for a refresh when the token has expired, and connects with the new one', async () => {
      auth.getValidAccessToken.mockReturnValue(null);
      const service = await create();

      expect(auth.refresh).toHaveBeenCalledTimes(1);
      expect(fake.connection.tokens).toEqual(['access-b']);
      expect(service.connected()).toBe(true);
    });

    it('opens sign-in when the refresh fails, does not connect and does not try again by itself', async () => {
      auth.getValidAccessToken.mockReturnValue(null);
      auth.refresh.mockResolvedValue(false);
      const service = await create();
      await vi.advanceTimersByTimeAsync(10 * 60_000);

      expect(auth.redirectToSignIn).toHaveBeenCalledTimes(1);
      expect(fake.connection.startCalls).toHaveLength(1);
      expect(fake.connection.tokens[0]).toBeInstanceOf(Error);
      expect(service.connected()).toBe(false);
    });

    it('shows nothing and builds nothing more when the library does not load', async () => {
      fake.failLoad = true;
      const service = await create();
      await navigate('/a');
      await navigate('/b');

      expect(fake.connections).toHaveLength(0);
      expect(service.connected()).toBe(false);
      expect(catchUps).toBe(0);
    });
  });

  describe('NotificationCreated', () => {
    it('puts each event on notifications$', async () => {
      await create();

      fake.connection.emit(notificationCreated());
      fake.connection.emit(notificationCreated({ notificationId: 'n-2', tab: 'estimates' }));

      expect(events.map((event) => [event.notificationId, event.tab])).toEqual([
        ['01938a3c-0000-7000-8000-000000000001', 'invoices'],
        ['n-2', 'estimates'],
      ]);
    });

    it('drops an event it has seen, by its notificationId', async () => {
      await create();

      fake.connection.emit(notificationCreated());
      fake.connection.emit(notificationCreated());

      expect(events).toHaveLength(1);
    });

    it(`keeps the last ${REALTIME_SEEN_IDS} ids only`, async () => {
      expect(REALTIME_SEEN_IDS).toBe(50);
      await create();

      for (let i = 0; i <= REALTIME_SEEN_IDS; i++) {
        fake.connection.emit(notificationCreated({ notificationId: `n-${i}` }));
      }
      fake.connection.emit(notificationCreated({ notificationId: `n-${REALTIME_SEEN_IDS}` }));
      fake.connection.emit(notificationCreated({ notificationId: 'n-0' }));

      expect(events).toHaveLength(REALTIME_SEEN_IDS + 2);
      expect(events.at(-1)!.notificationId).toBe('n-0');
    });

    it('ignores a payload that is not the contract', async () => {
      await create();

      fake.connection.emit({ notificationId: 'n-1', tab: 'jobs' });
      fake.connection.emit(null);
      fake.connection.emit('NotificationCreated');

      expect(events).toHaveLength(0);
    });
  });

  describe('DocumentChanged (live updates T3)', () => {
    async function listen(): Promise<{
      service: RealtimeService;
      changes: DocumentChangedEvent[];
    }> {
      const service = await create();
      const changes: DocumentChangedEvent[] = [];
      service.documentChanges$.subscribe((event) => changes.push(event));
      return { service, changes };
    }

    it('puts each event on documentChanges$', async () => {
      const { changes } = await listen();

      emitDocumentChanged(fake.connection, documentChanged());
      emitDocumentChanged(
        fake.connection,
        documentChanged({ kind: 'invoice', change: 'Deleted', version: null }),
      );

      expect(changes.map((event) => [event.kind, event.change, event.version])).toEqual([
        ['estimate', 'Edited', 1],
        ['invoice', 'Deleted', null],
      ]);
    });

    it('drops a repeat of the same kind, id, change and version, and keeps another version or change', async () => {
      const { changes } = await listen();

      emitDocumentChanged(fake.connection, documentChanged());
      emitDocumentChanged(fake.connection, documentChanged());
      emitDocumentChanged(fake.connection, documentChanged({ version: 2 }));
      emitDocumentChanged(fake.connection, documentChanged({ change: 'Approved' }));
      emitDocumentChanged(fake.connection, documentChanged({ kind: 'invoice' }));

      expect(changes).toHaveLength(4);
    });

    it('never drops a LinkGenerated: a link generated again keeps the version', async () => {
      const { changes } = await listen();

      emitDocumentChanged(
        fake.connection,
        documentChanged({ change: 'LinkGenerated', version: 0 }),
      );
      emitDocumentChanged(
        fake.connection,
        documentChanged({ change: 'LinkGenerated', version: 0 }),
      );

      expect(changes).toHaveLength(2);
    });

    it(`keeps the last ${REALTIME_SEEN_IDS} changes only`, async () => {
      const { changes } = await listen();

      for (let version = 0; version <= REALTIME_SEEN_IDS; version++) {
        emitDocumentChanged(fake.connection, documentChanged({ version }));
      }
      emitDocumentChanged(fake.connection, documentChanged({ version: REALTIME_SEEN_IDS }));
      emitDocumentChanged(fake.connection, documentChanged({ version: 0 }));

      expect(changes).toHaveLength(REALTIME_SEEN_IDS + 2);
      expect(changes.at(-1)!.version).toBe(0);
    });

    it('ignores a payload that is not the contract, and a NotificationCreated is not a document change', async () => {
      const { changes } = await listen();

      emitDocumentChanged(fake.connection, { ...documentChanged(), kind: 'job' });
      emitDocumentChanged(fake.connection, { ...documentChanged(), change: 'Opened' });
      emitDocumentChanged(fake.connection, { ...documentChanged(), version: null });
      emitDocumentChanged(fake.connection, null);
      fake.connection.emit(notificationCreated());

      expect(changes).toHaveLength(0);
    });

    it('gives the changes of one document, and of one Job', async () => {
      const { service } = await listen();
      const ofEstimate: DocumentChangedEvent[] = [];
      const ofJob: DocumentChangedEvent[] = [];
      service.documentChanges('estimate', 'e-1').subscribe((event) => ofEstimate.push(event));
      service.jobChanges('j-1').subscribe((event) => ofJob.push(event));

      emitDocumentChanged(fake.connection, documentChanged({ documentId: 'e-1', jobId: 'j-1' }));
      emitDocumentChanged(
        fake.connection,
        documentChanged({ kind: 'invoice', documentId: 'e-1', jobId: 'j-1' }),
      );
      emitDocumentChanged(fake.connection, documentChanged({ documentId: 'e-2', jobId: 'j-2' }));

      expect(ofEstimate.map((event) => event.kind)).toEqual(['estimate']);
      expect(ofJob.map((event) => event.kind)).toEqual(['estimate', 'invoice']);
    });
  });

  describe('destroyed (Sign out) while a start is on its way', () => {
    it('stops a connection whose start answers after it, and is not connected', async () => {
      fake.holdStarts = true;
      const service = await create();
      const connection = fake.connection;
      expect(connection.state).toBe('Connecting');

      TestBed.resetTestingModule();
      connection.finishStart();
      await vi.advanceTimersByTimeAsync(0);

      expect(connection.stopCalls).toBe(2);
      expect(connection.state).toBe('Disconnected');
      expect(service.connected()).toBe(false);
    });

    it('the stop makes the start fail, and nothing is connected', async () => {
      fake.holdStarts = true;
      const service = await create();
      const connection = fake.connection;

      TestBed.resetTestingModule();
      await vi.advanceTimersByTimeAsync(0);

      expect(connection.stopCalls).toBe(1);
      expect(connection.state).toBe('Disconnected');
      expect(service.connected()).toBe(false);
      expect(catchUps).toBe(0);
    });
  });

  it('stops the connection when it is destroyed (Sign out), and starts nothing after', async () => {
    await create();
    const connection = fake.connection;

    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(0);
    expect(connection.stopCalls).toBe(1);
    expect(connection.state).toBe('Disconnected');

    setVisibility('hidden');
    setVisibility('visible');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await vi.advanceTimersByTimeAsync(5 * 60_000);

    expect(connection.startCalls).toHaveLength(1);
    expect(fake.connections).toHaveLength(1);
  });
});
