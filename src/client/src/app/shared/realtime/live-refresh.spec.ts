import { DestroyRef, Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { LIVE_GATHER_MS, LIVE_RUN_TIMEOUT_MS, LiveBatch, liveRefresh } from './live-refresh';

/*
 * The live refresh of a screen (live updates T3, decisions 11 and B1): gather for 300 ms, act once, hold during the
 * screen's own request or an open sheet, skip what the screen already shows, one action at a time with one follow-up.
 */

interface Harness {
  readonly events: Subject<number>;
  readonly catchUp: Subject<void>;
  readonly held: ReturnType<typeof signal<boolean>>;
  readonly shown: ReturnType<typeof signal<number>>;
  readonly runs: LiveBatch<number>[];
  finish: () => void;
  destroy: () => void;
}

function setUp(
  options: {
    slow?: boolean;
    run?: (batch: LiveBatch<number>) => Promise<void> | void;
    counts?: (version: number) => boolean;
  } = {},
): Harness {
  const events = new Subject<number>();
  const catchUp = new Subject<void>();
  const held = signal(false);
  const shown = signal(0);
  const runs: LiveBatch<number>[] = [];
  let finish = () => undefined as void;
  const injector = Injector.create({
    providers: [{ provide: DestroyRef, useFactory: () => new TestDestroyRef() }],
    parent: TestBed.inject(Injector),
  });
  const destroyRef = injector.get(DestroyRef) as TestDestroyRef;
  liveRefresh<number>(
    {
      events,
      catchUp,
      held: () => held(),
      counts: options.counts ?? ((version) => version > shown()),
      run: (batch) => {
        runs.push(batch);
        if (options.run) {
          return options.run(batch);
        }
        if (!options.slow) {
          return;
        }
        return new Promise<void>((resolve) => (finish = resolve));
      },
    },
    injector,
  );
  TestBed.tick();
  return {
    events,
    catchUp,
    held,
    shown,
    runs,
    finish: () => finish(),
    destroy: () => destroyRef.destroy(),
  };
}

class TestDestroyRef extends DestroyRef {
  private readonly callbacks: (() => void)[] = [];
  override destroyed = false;
  override onDestroy(callback: () => void): () => void {
    this.callbacks.push(callback);
    return () => undefined;
  }
  destroy(): void {
    this.destroyed = true;
    this.callbacks.forEach((callback) => callback());
  }
}

describe('liveRefresh', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('gathers the events of 300 ms and acts once', () => {
    const harness = setUp();

    harness.events.next(1);
    vi.advanceTimersByTime(LIVE_GATHER_MS - 1);
    harness.events.next(2);
    expect(harness.runs).toEqual([]);
    vi.advanceTimersByTime(1);

    expect(harness.runs).toEqual([{ events: [1, 2], catchUp: false }]);
  });

  it('waits while held and acts once the hold ends', () => {
    const harness = setUp();
    harness.held.set(true);
    TestBed.tick();

    harness.events.next(1);
    vi.advanceTimersByTime(LIVE_GATHER_MS * 3);
    expect(harness.runs).toEqual([]);
    harness.held.set(false);
    TestBed.tick();

    expect(harness.runs).toEqual([{ events: [1], catchUp: false }]);
  });

  it('skips, after the hold, an event the screen already shows', () => {
    const harness = setUp();
    harness.held.set(true);
    TestBed.tick();

    harness.events.next(1);
    vi.advanceTimersByTime(LIVE_GATHER_MS);
    // The own request answered with the same version.
    harness.shown.set(1);
    harness.held.set(false);
    TestBed.tick();

    expect(harness.runs).toEqual([]);
  });

  it('acts on a catch-up alone', () => {
    const harness = setUp();

    harness.catchUp.next();
    vi.advanceTimersByTime(LIVE_GATHER_MS);

    expect(harness.runs).toEqual([{ events: [], catchUp: true }]);
  });

  it('acts one at a time with one follow-up for everything that came meanwhile', async () => {
    const harness = setUp({ slow: true });

    harness.events.next(1);
    vi.advanceTimersByTime(LIVE_GATHER_MS);
    harness.events.next(2);
    vi.advanceTimersByTime(LIVE_GATHER_MS);
    harness.events.next(3);
    vi.advanceTimersByTime(LIVE_GATHER_MS);
    expect(harness.runs.length).toBe(1);

    harness.finish();
    await vi.advanceTimersByTimeAsync(0);

    expect(harness.runs).toEqual([
      { events: [1], catchUp: false },
      { events: [2, 3], catchUp: false },
    ]);
  });

  it('acts on events and a catch-up together in one batch', () => {
    const harness = setUp();

    harness.events.next(1);
    harness.catchUp.next();
    vi.advanceTimersByTime(LIVE_GATHER_MS);

    expect(harness.runs).toEqual([{ events: [1], catchUp: true }]);
  });

  it('calls nothing for a follow-up whose events the screen already shows', async () => {
    const harness = setUp({ slow: true });

    harness.events.next(1);
    vi.advanceTimersByTime(LIVE_GATHER_MS);
    harness.events.next(2);
    vi.advanceTimersByTime(LIVE_GATHER_MS);
    // The first action answered with version 2.
    harness.shown.set(2);
    harness.finish();
    await vi.advanceTimersByTimeAsync(0);

    expect(harness.runs).toEqual([{ events: [1], catchUp: false }]);
  });

  it.each([
    [
      'throws',
      () => {
        throw new Error('Broken.');
      },
    ],
    ['rejects', () => Promise.reject(new Error('Broken.'))],
  ])('keeps working after an action that %s', async (_, broken: () => Promise<void> | void) => {
    let first = true;
    const harness = setUp({
      run: () => {
        if (first) {
          first = false;
          return broken();
        }
      },
    });

    harness.events.next(1);
    await vi.advanceTimersByTimeAsync(LIVE_GATHER_MS);
    harness.events.next(2);
    await vi.advanceTimersByTimeAsync(LIVE_GATHER_MS);

    expect(harness.runs.map((batch) => batch.events)).toEqual([[1], [2]]);
  });

  it(`lets the next batch run ${LIVE_RUN_TIMEOUT_MS / 1000} s after an action that never ends`, async () => {
    const harness = setUp({ run: () => new Promise<void>(() => undefined) });

    harness.events.next(1);
    await vi.advanceTimersByTimeAsync(LIVE_GATHER_MS);
    harness.events.next(2);
    await vi.advanceTimersByTimeAsync(LIVE_GATHER_MS);
    expect(harness.runs).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(LIVE_RUN_TIMEOUT_MS);

    expect(harness.runs.map((batch) => batch.events)).toEqual([[1], [2]]);
  });

  it('a counts that throws skips that event only, and a later batch still runs', async () => {
    let throws = true;
    const harness = setUp({
      counts: (version) => {
        if (version === 1 && throws) {
          throws = false;
          throw new Error('A broken own-change check.');
        }
        return true;
      },
    });

    harness.events.next(1);
    harness.events.next(2);
    await vi.advanceTimersByTimeAsync(LIVE_GATHER_MS);
    harness.events.next(3);
    await vi.advanceTimersByTimeAsync(LIVE_GATHER_MS);

    expect(harness.runs.map((batch) => batch.events)).toEqual([[2], [3]]);
  });

  it('does nothing after the screen is destroyed', () => {
    const harness = setUp();

    harness.events.next(1);
    harness.destroy();
    vi.advanceTimersByTime(LIVE_GATHER_MS);

    expect(harness.runs).toEqual([]);
  });
});
