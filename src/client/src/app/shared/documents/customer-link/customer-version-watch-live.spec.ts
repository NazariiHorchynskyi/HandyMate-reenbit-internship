import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { API_BASE_URL, SwaggerException } from '../../../api/generated/api-client';
import { VERSION_CHANGED_EVENT } from '../../realtime/realtime-contract';
import {
  FakeRealtime,
  FakeRealtimeConnection,
  provideFakeRealtime,
} from '../../realtime/realtime.testing';
import {
  CustomerVersionWatch,
  IDLE_STOP_MS,
  LIVE_CHECK_INTERVAL_MS,
  LIVE_HIDDEN_STOP_MS,
  VERSION_CHECK_INTERVAL_MS,
} from './customer-version-watch';

/*
 * The Customer's page live (Design Note live updates T4, section 2 and decisions 1 to 11): `CustomerVersionWatch` with
 * a `live` source connects to T1's Customer hub while a document shows, the tab is visible and the page is not idle,
 * calls `Watch` once per connection, and turns `VersionChanged` into one run of the check it already has. The connection
 * is T2's stand-in (`realtime.testing.ts`); all time is fake; the visibility is the document's.
 */

@Component({
  selector: 'app-watching-page',
  template: '',
  providers: [CustomerVersionWatch],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class WatchingPage {
  readonly watch = inject(CustomerVersionWatch);
}

const API = 'http://api.test';
const TOKEN = 'link-token-1';

/** A failed version check as the generated client throws it (status 0: no network). */
function failure(status: number): SwaggerException {
  return new SwaggerException('x', status, '', {}, null);
}

describe('CustomerVersionWatch, live', () => {
  let fake: FakeRealtime;
  let fixture: ComponentFixture<WatchingPage>;
  let watch: CustomerVersionWatch;
  let read: ReturnType<typeof vi.fn<() => Observable<number>>>;
  let found: ReturnType<typeof vi.fn<(version: number) => void>>;
  let ended: ReturnType<typeof vi.fn<(error: unknown) => void>>;
  let visibility: DocumentVisibilityState;
  let shown: ReturnType<typeof signal<number | null>>;
  let paused: ReturnType<typeof signal<boolean>>;

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    fake = new FakeRealtime();
    shown = signal<number | null>(3);
    paused = signal(false);
    read = vi.fn(() => of(3));
    found = vi.fn();
    ended = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideFakeRealtime(fake), { provide: API_BASE_URL, useValue: API }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  /** The page starts its watch, live unless `live` is false, and lets the library load and the hub answer. */
  async function begin(live = true): Promise<void> {
    fixture = TestBed.createComponent(WatchingPage);
    watch = fixture.componentInstance.watch;
    watch.start({
      read,
      shown,
      paused,
      found,
      ended,
      ...(live ? { live: { kind: 'estimate' as const, token: () => TOKEN } } : {}),
    });
    await settle();
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(0);
      if (!fixture.componentRef.hostView.destroyed) {
        fixture.detectChanges();
      }
    }
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    await settle();
  }

  async function setVisibility(state: DocumentVisibilityState): Promise<void> {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  }

  /** The latest connection the watch built; the check fails (not throws) when it built none. */
  function connection(): FakeRealtimeConnection {
    expect(fake.connections.length, 'connections built').toBeGreaterThan(0);
    return fake.connection;
  }

  /** Every start of every connection the watch built. */
  function starts(): number {
    return fake.connections.reduce((sum, built) => sum + built.startCalls.length, 0);
  }

  /** Every `Watch` the watch called, on any connection. */
  function watchCalls(): unknown[][] {
    return fake.connections.flatMap((built) =>
      built.invokeCalls.filter((call) => call.method === 'Watch').map((call) => call.args),
    );
  }

  /** The hub sends `VersionChanged` with `payload` to the latest connection. */
  async function versionChanged(payload: unknown): Promise<void> {
    connection().emit(payload, VERSION_CHANGED_EVENT);
    await settle();
  }

  describe('connecting', () => {
    it('connects to the Customer hub past the service worker once a document shows, with no token', async () => {
      shown.set(null);
      await begin();
      expect(fake.connections).toHaveLength(0);

      shown.set(3);
      await settle();

      expect(fake.connections).toHaveLength(1);
      expect(connection().url).toBe(`${API}/hubs/customer?ngsw-bypass=true`);
      expect(connection().startCalls).toHaveLength(1);
      expect(connection().options.accessTokenFactory).toBeUndefined();
      expect(connection().tokens).toEqual([]);
    });

    it('connects to nothing without a live source, and checks every 60 seconds as today', async () => {
      await begin(false);

      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(fake.connections).toHaveLength(0);
      expect(read).toHaveBeenCalledOnce();
    });

    it('connects to nothing while the tab is hidden, and connects when it comes back', async () => {
      visibility = 'hidden';
      await begin();
      expect(fake.connections).toHaveLength(0);

      await setVisibility('visible');

      expect(starts()).toBe(1);
    });

    it('calls Watch once the connection has started, never before, with the kind and the token', async () => {
      fake.holdStarts = true;
      await begin();
      expect(connection().startCalls).toHaveLength(1);
      expect(watchCalls()).toEqual([]);

      connection().finishStart();
      await settle();

      expect(watchCalls()).toEqual([['estimate', TOKEN]]);
    });

    it('the page goes during the start: the start is stopped and Watch never called', async () => {
      fake.holdStarts = true;
      await begin();

      fixture.destroy();
      await settle();

      expect(connection().stopCalls).toBe(1);
      expect(watchCalls()).toEqual([]);
    });

    it.each([[{ watching: true }], [{ watching: false }]])(
      'the page goes while Watch waits for its answer: the connection stops at once, and the late %o reports nothing',
      async (late) => {
        let answer: (value: unknown) => void = () => undefined;
        fake.invokeAnswers.push(() => new Promise((resolve) => (answer = resolve)));
        await begin();
        expect(watchCalls()).toHaveLength(1);

        fixture.destroy();
        await settle();
        expect(connection().stopCalls).toBe(1);

        answer(late);
        await settle();

        expect(read).not.toHaveBeenCalled();
        expect(starts()).toBe(1);
        expect(connection().stopCalls).toBe(1);
      },
    );

    it('a card during the start stops it; the document shown again connects again with no nudge', async () => {
      fake.holdStarts = true;
      await begin();

      shown.set(null);
      await settle();
      expect(connection().stopCalls).toBe(1);

      shown.set(3);
      await settle();
      connection().finishStart();
      await settle();

      expect(starts()).toBe(2);
      expect(watchCalls()).toEqual([['estimate', TOKEN]]);
    });

    it('a drop during Watch is no refusal: the reconnect calls Watch again and the connection stays', async () => {
      fake.invokeAnswers.push(() => {
        fake.connection.drop();
        return new Error('Connection lost.');
      });
      await begin();
      expect(watchCalls()).toHaveLength(1);
      read.mockClear();

      connection().reconnect();
      await settle();

      expect(watchCalls()).toHaveLength(2);
      expect(read).toHaveBeenCalledOnce();
      expect(connection().stopCalls).toBe(0);
    });

    it('calls Watch only once on one connection, whatever comes after', async () => {
      await begin();

      await versionChanged({ version: 4 });
      await wait(LIVE_CHECK_INTERVAL_MS);
      watch.wake();
      await settle();

      expect(watchCalls()).toEqual([['estimate', TOKEN]]);
    });

    it('watching: one version check at once, as a change may have come before the hub joined', async () => {
      read.mockReturnValue(of(4));

      await begin();

      expect(read).toHaveBeenCalledOnce();
      expect(found).toHaveBeenCalledExactlyOnceWith(4);
    });

    it.each([
      ['{ watching: false }', { watching: false }],
      ['a failed Watch', new Error('The connection was closed.')],
      ['an answer that is not the contract', 'yes'],
    ])(
      '%s: one check, the connection stops, the page polls every 60 seconds and never connects again',
      async (_name, answer) => {
        fake.invokeAnswers.push(answer);

        await begin();

        expect(watchCalls()).toHaveLength(1);
        expect(read).toHaveBeenCalledOnce();
        expect(connection().stopCalls).toBeGreaterThan(0);

        await setVisibility('hidden');
        await wait(LIVE_HIDDEN_STOP_MS);
        await setVisibility('visible');
        await wait(IDLE_STOP_MS);
        watch.wake();
        await settle();
        read.mockClear();
        await wait(VERSION_CHECK_INTERVAL_MS);

        expect(starts()).toBe(1);
        expect(read).toHaveBeenCalledOnce();
      },
    );

    it('a library that does not load: no error, and the page checks every 60 seconds as today', async () => {
      fake.failLoad = true;
      await begin();
      read.mockClear();

      await wait(VERSION_CHECK_INTERVAL_MS);
      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(read).toHaveBeenCalledTimes(2);
      expect(ended).not.toHaveBeenCalled();
    });

    it('a start that fails: the page polls every 60 seconds and the next return to the tab connects again', async () => {
      fake.startErrors.push(new Error('No network.'));
      await begin();
      read.mockClear();

      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(read).toHaveBeenCalledOnce();

      await setVisibility('hidden');
      await setVisibility('visible');

      expect(starts()).toBe(2);
      expect(watchCalls()).toEqual([['estimate', TOKEN]]);
    });
  });

  describe('VersionChanged', () => {
    beforeEach(async () => {
      await begin();
      read.mockClear();
      found.mockClear();
    });

    it('a version above the one shown: one check, which reports it', async () => {
      read.mockReturnValue(of(4));

      await versionChanged({ version: 4 });

      expect(read).toHaveBeenCalledOnce();
      expect(found).toHaveBeenCalledExactlyOnceWith(4);
    });

    it.each([3, 2])('version %i, equal to the one shown or lower: nothing', async (version) => {
      await versionChanged({ version });

      expect(read).not.toHaveBeenCalled();
    });

    it('the same higher version twice: one check', async () => {
      read.mockReturnValue(of(4));

      await versionChanged({ version: 4 });
      await versionChanged({ version: 4 });

      expect(read).toHaveBeenCalledOnce();
    });

    it('the same version again after its check failed: it checks again', async () => {
      read.mockReturnValueOnce(throwError(() => failure(503))).mockReturnValue(of(4));

      await versionChanged({ version: 4 });
      expect(read).toHaveBeenCalledOnce();
      await versionChanged({ version: 4 });

      expect(read).toHaveBeenCalledTimes(2);
      expect(found).toHaveBeenCalledExactlyOnceWith(4);
    });

    it('null (the document was deleted): one check, and its 404 ends the page', async () => {
      const notFound = { status: 404 };
      read.mockReturnValue(throwError(() => notFound));

      await versionChanged({ version: null });

      expect(read).toHaveBeenCalledOnce();
      expect(ended).toHaveBeenCalledExactlyOnceWith(notFound);
    });

    it('the old link after Revise or Move to Active: the higher version checks, and the old token gets its 404', async () => {
      const notFound = { status: 404 };
      read.mockReturnValue(throwError(() => notFound));

      await versionChanged({ version: 4 });

      expect(ended).toHaveBeenCalledExactlyOnceWith(notFound);
    });

    it('Cancel job: the higher version checks, and its 410 ends the page', async () => {
      const gone = { status: 410 };
      read.mockReturnValue(throwError(() => gone));

      await versionChanged({ version: 4 });

      expect(ended).toHaveBeenCalledExactlyOnceWith(gone);
    });

    it.each([
      ['no payload', undefined],
      ['text', '4'],
      ['no version', {}],
      ['a version as text', { version: '4' }],
    ])('%s: nothing', async (_name, payload) => {
      await versionChanged(payload);

      expect(read).not.toHaveBeenCalled();
    });

    it('while the banner is up: a higher version still checks, and the connection stays', async () => {
      paused.set(true);
      await settle();
      const gone = { status: 410 };
      read.mockReturnValue(throwError(() => gone));

      await versionChanged({ version: 5 });

      expect(read).toHaveBeenCalledOnce();
      expect(ended).toHaveBeenCalledOnce();
      expect(connection().stopCalls).toBe(0);
    });

    it('one check at a time: events while a check is on its way add one follow-up after it, not more', async () => {
      const answer = new Subject<number>();
      read.mockReturnValueOnce(answer).mockReturnValue(of(6));

      await versionChanged({ version: 4 });
      await versionChanged({ version: 5 });
      await versionChanged({ version: 6 });

      expect(read).toHaveBeenCalledOnce();
      answer.next(5);
      answer.complete();
      await settle();
      expect(read).toHaveBeenCalledTimes(2);
      expect(found.mock.calls).toEqual([[5], [6]]);
    });

    it.each([
      ['a higher version', 4, of(4), 'found'],
      ['null', null, throwError(() => ({ status: 404 })), 'ended'],
    ] as const)(
      '%s while a check is on its way that answers the old version: one more check after it',
      async (_name, version, then, reported) => {
        const answer = new Subject<number>();
        read.mockReturnValueOnce(answer).mockReturnValue(then);
        void watch.check();

        await versionChanged({ version });
        expect(read).toHaveBeenCalledOnce();

        answer.next(3);
        answer.complete();
        await settle();

        expect(read).toHaveBeenCalledTimes(2);
        expect(reported === 'found' ? found : ended).toHaveBeenCalled();
        if (reported === 'found') {
          expect(found).toHaveBeenLastCalledWith(4);
        }
      },
    );

    it('after a reconnect the same version checks again: nothing is replayed, so nothing counts as seen', async () => {
      await versionChanged({ version: 5 });
      expect(read).toHaveBeenCalledOnce();

      connection().drop();
      connection().reconnect();
      await settle();
      read.mockClear();
      await versionChanged({ version: 5 });

      expect(read).toHaveBeenCalledOnce();
    });

    it('an event while the tab is hidden: nothing, and the return to the tab checks at once', async () => {
      await setVisibility('hidden');

      await versionChanged({ version: 4 });
      expect(read).not.toHaveBeenCalled();

      await setVisibility('visible');
      expect(read).toHaveBeenCalledOnce();
    });
  });

  describe('a check on its way', () => {
    /** The next read waits for `answer`; every read after it finds version 4. */
    function holdNextRead(): Subject<number> {
      const answer = new Subject<number>();
      read.mockReturnValueOnce(answer).mockReturnValue(of(4));
      return answer;
    }

    async function answerOld(answer: Subject<number>): Promise<void> {
      answer.next(3);
      answer.complete();
      await settle();
    }

    it('the Watch answer while another check is on its way: one more check after it', async () => {
      fake.holdStarts = true;
      await begin();
      const answer = holdNextRead();
      void watch.check();

      connection().finishStart();
      await settle();
      expect(watchCalls()).toHaveLength(1);
      expect(read).toHaveBeenCalledOnce();

      await answerOld(answer);
      expect(read).toHaveBeenCalledTimes(2);
      expect(found).toHaveBeenLastCalledWith(4);
    });

    it('the return to the tab while another check is on its way: one more check after it', async () => {
      await begin();
      read.mockClear();
      const answer = holdNextRead();
      void watch.check();

      await setVisibility('hidden');
      await setVisibility('visible');
      expect(read).toHaveBeenCalledOnce();

      await answerOld(answer);
      expect(read).toHaveBeenCalledTimes(2);
      expect(found).toHaveBeenLastCalledWith(4);
    });

    it('a tap after idle while another check is on its way: one more check after it, not more', async () => {
      await begin();
      await wait(IDLE_STOP_MS);
      read.mockClear();
      const answer = holdNextRead();
      void watch.check();

      watch.wake();
      await settle();
      expect(watchCalls()).toHaveLength(2);
      expect(read).toHaveBeenCalledOnce();

      await answerOld(answer);
      expect(read).toHaveBeenCalledTimes(2);
      expect(found).toHaveBeenLastCalledWith(4);
    });
  });

  describe('timers', () => {
    it.each([
      ['429', 429],
      ['a 5xx', 503],
      ['no network', 0],
    ])(
      'a check that fails with %s while connected: the next in 60 seconds until one works, then every 10 minutes',
      async (_name, status) => {
        await begin();
        read.mockClear();
        read
          .mockReturnValueOnce(throwError(() => failure(status)))
          .mockReturnValueOnce(throwError(() => failure(status)))
          .mockReturnValue(of(3));

        await wait(LIVE_CHECK_INTERVAL_MS);
        expect(read).toHaveBeenCalledOnce();
        await wait(VERSION_CHECK_INTERVAL_MS);
        expect(read).toHaveBeenCalledTimes(2);
        await wait(VERSION_CHECK_INTERVAL_MS);
        expect(read).toHaveBeenCalledTimes(3);

        await wait(LIVE_CHECK_INTERVAL_MS - VERSION_CHECK_INTERVAL_MS);
        expect(read).toHaveBeenCalledTimes(3);
        await wait(VERSION_CHECK_INTERVAL_MS);
        expect(read).toHaveBeenCalledTimes(4);
        expect(ended).not.toHaveBeenCalled();
        expect(connection().stopCalls).toBe(0);
      },
    );

    it('while connected: a check every 10 minutes, not every 60 seconds', async () => {
      expect(LIVE_CHECK_INTERVAL_MS).toBe(10 * 60_000);
      await begin();
      read.mockClear();

      await wait(LIVE_CHECK_INTERVAL_MS - VERSION_CHECK_INTERVAL_MS);
      expect(read).not.toHaveBeenCalled();

      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(read).toHaveBeenCalledOnce();
    });

    it('after a drop: every 60 seconds until it reconnects, then every 10 minutes again', async () => {
      await begin();
      connection().drop();
      await settle();
      read.mockClear();

      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(read).toHaveBeenCalledOnce();

      connection().reconnect();
      await settle();
      read.mockClear();
      await wait(LIVE_CHECK_INTERVAL_MS - VERSION_CHECK_INTERVAL_MS);
      expect(read).not.toHaveBeenCalled();
    });

    it('while the banner is up: no timer, connected or not, as today', async () => {
      await begin();
      paused.set(true);
      await settle();
      read.mockClear();

      await wait(2 * LIVE_CHECK_INTERVAL_MS);

      expect(read).not.toHaveBeenCalled();
    });
  });

  describe('reconnect', () => {
    it('after an automatic reconnect: Watch once more on the new connection, and one check', async () => {
      await begin();
      read.mockClear();

      connection().drop();
      connection().reconnect();
      await settle();

      expect(watchCalls()).toEqual([
        ['estimate', TOKEN],
        ['estimate', TOKEN],
      ]);
      expect(read).toHaveBeenCalledOnce();
    });

    it('Watch refused after an automatic reconnect: the connection stops, the page polls every 60 seconds and never connects again', async () => {
      await begin();
      connection().invokeAnswers.push({ watching: false });

      connection().drop();
      connection().reconnect();
      await settle();
      expect(watchCalls()).toHaveLength(2);
      expect(connection().stopCalls).toBe(1);
      read.mockClear();

      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(read).toHaveBeenCalledOnce();
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(read).toHaveBeenCalledTimes(2);

      await setVisibility('hidden');
      await wait(LIVE_HIDDEN_STOP_MS);
      await setVisibility('visible');
      await wait(IDLE_STOP_MS);
      watch.wake();
      await settle();
      expect(starts()).toBe(1);
    });

    it.each([
      [
        'a start that failed',
        async () => {
          fake.startErrors.push(new Error('No network.'));
          await begin();
        },
      ],
      [
        'a connection closed after the delays gave up',
        async () => {
          await begin();
          connection().drop();
          connection().giveUp();
          await settle();
        },
      ],
    ])('%s, then 60 idle minutes: a tap connects again, with Watch', async (_name, fail) => {
      await fail();
      await wait(IDLE_STOP_MS);
      expect(starts()).toBe(1);
      const watchesBefore = watchCalls().length;

      watch.wake();
      await settle();

      expect(starts()).toBe(2);
      expect(watchCalls()).toHaveLength(watchesBefore + 1);
    });

    it('after the delays gave up: the next return to the tab connects again, with Watch', async () => {
      await begin();
      connection().drop();
      connection().giveUp();
      await settle();
      expect(starts()).toBe(1);

      await setVisibility('hidden');
      await setVisibility('visible');

      expect(starts()).toBe(2);
      expect(watchCalls()).toHaveLength(2);
    });
  });

  describe('hidden, idle and the cards', () => {
    it('hidden: the connection stops 30 seconds later, not before', async () => {
      expect(LIVE_HIDDEN_STOP_MS).toBe(30_000);
      await begin();

      await setVisibility('hidden');
      await wait(LIVE_HIDDEN_STOP_MS - 1);
      expect(connection().stopCalls).toBe(0);

      await wait(1);
      expect(connection().stopCalls).toBe(1);
    });

    it('back within 30 seconds: the connection stays and no new one starts; the check runs at once as today', async () => {
      await begin();
      read.mockClear();

      await setVisibility('hidden');
      await wait(LIVE_HIDDEN_STOP_MS / 2);
      await setVisibility('visible');
      await wait(LIVE_HIDDEN_STOP_MS);

      expect(connection().stopCalls).toBe(0);
      expect(starts()).toBe(1);
      expect(read).toHaveBeenCalledOnce();
    });

    it('back after the stop: connects again, with Watch and one check', async () => {
      await begin();
      await setVisibility('hidden');
      await wait(LIVE_HIDDEN_STOP_MS);
      read.mockClear();

      await setVisibility('visible');

      expect(starts()).toBe(2);
      expect(watchCalls()).toHaveLength(2);
      expect(read).toHaveBeenCalled();
    });

    it('60 idle minutes: the connection stops and nothing checks; a tap connects again and checks at once', async () => {
      await begin();

      await wait(IDLE_STOP_MS);
      expect(connection().stopCalls).toBe(1);
      const before = read.mock.calls.length;
      await wait(IDLE_STOP_MS);
      expect(read).toHaveBeenCalledTimes(before);

      watch.wake();
      await settle();

      expect(starts()).toBe(2);
      expect(watchCalls()).toHaveLength(2);
      expect(read.mock.calls.length).toBeGreaterThan(before);
    });

    it('60 idle minutes with the banner up: the connection stops too; a tap connects again', async () => {
      await begin();
      paused.set(true);
      await settle();

      await wait(IDLE_STOP_MS);
      expect(connection().stopCalls).toBe(1);

      watch.wake();
      await settle();
      expect(starts()).toBe(2);
    });

    it('a connection that drops and comes back does not start the idle count over', async () => {
      await begin();

      for (let i = 0; i < 11; i++) {
        await wait(5 * 60_000);
        connection().drop();
        connection().reconnect();
        await settle();
      }
      expect(connection().stopCalls).toBe(0);
      await wait(5 * 60_000);

      expect(connection().stopCalls).toBe(1);
    });

    it('a tap while active keeps the connection past 60 minutes', async () => {
      await begin();

      await wait(IDLE_STOP_MS - LIVE_CHECK_INTERVAL_MS);
      watch.wake();
      await wait(LIVE_CHECK_INTERVAL_MS * 2);

      expect(connection().stopCalls).toBe(0);
      expect(starts()).toBe(1);
    });

    it('a card (no document shows): the connection stops; a document shown again connects again', async () => {
      await begin();

      shown.set(null);
      await settle();
      expect(connection().stopCalls).toBe(1);

      shown.set(3);
      await settle();
      expect(starts()).toBe(2);
    });

    it('the page goes: the connection stops and nothing starts it again', async () => {
      await begin();

      fixture.destroy();
      await settle();
      await setVisibility('hidden');
      await setVisibility('visible');

      expect(connection().stopCalls).toBe(1);
      expect(starts()).toBe(1);
    });
  });
});
