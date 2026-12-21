import { DestroyRef, Injector, effect, inject, untracked } from '@angular/core';
import { Observable } from 'rxjs';

/** How long a screen gathers live events before it acts once: a Cancel job (two events) makes one read. */
export const LIVE_GATHER_MS = 300;

/**
 * How long the helper waits for an action that does not end (a read with no answer, the list read's limit): then the
 * next batch may run, so one stuck read never stops the screen's live updates.
 */
export const LIVE_RUN_TIMEOUT_MS = 15_000;

/** What a screen acts on: the events that counted, in the order they came, and whether a (re)connect asked for a read. */
export interface LiveBatch<E> {
  readonly events: readonly E[];
  /** The hub has just connected (`catchUp$`): nothing is replayed, so the screen reads once. */
  readonly catchUp: boolean;
}

export interface LiveRefreshOptions<E> {
  /** The screen's events: `documentChanges(kind, id)`, `jobChanges(jobId)` or `documentChanges$`. */
  readonly events: Observable<E>;
  /** `catchUp$`, when the screen reads once after each (re)connect. */
  readonly catchUp?: Observable<void>;
  /**
   * True while the screen's own request is on its way, or a sheet, menu or confirm the action must not close is open; it
   * reads signals, so the gathered events are acted on as soon as it turns false. An open sheet is never closed.
   */
  readonly held?: () => boolean;
  /**
   * Decided once the hold has ended, against what the screen shows then (the own-change rule): false skips the event,
   * for example one whose version the screen already shows.
   */
  readonly counts?: (event: E) => boolean;
  /**
   * The one action; a second batch waits for it to end (one follow-up for everything that came meanwhile), or for
   * `LIVE_RUN_TIMEOUT_MS` when it does not end.
   */
  readonly run: (batch: LiveBatch<E>) => Promise<unknown> | void;
}

/**
 * The live refresh of one screen (Story 6.7, live updates T3, decisions 11 and B1): the events are gathered for
 * `LIVE_GATHER_MS`, held while the screen's own request or an open sheet holds them, filtered by the own-change rule once
 * the hold has ended, then acted on once; one action at a time, with one follow-up for the events that came during it.
 * Call it in an injection context (a constructor); it stops when the screen is destroyed. With no events (no
 * connection) it never acts, and the screen works as before.
 */
export function liveRefresh<E>(options: LiveRefreshOptions<E>, injector = inject(Injector)): void {
  new LiveRefresh(options, injector);
}

class LiveRefresh<E> {
  private pending: E[] = [];
  private pendingCatchUp = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** The gathering time has passed: the batch waits only for the hold or the action on its way. */
  private due = false;
  private running = false;
  private destroyed = false;

  constructor(
    private readonly options: LiveRefreshOptions<E>,
    injector: Injector,
  ) {
    const events = options.events.subscribe((event) => {
      this.pending.push(event);
      this.schedule();
    });
    const catchUp = options.catchUp?.subscribe(() => {
      this.pendingCatchUp = true;
      this.schedule();
    });
    // The hold ending is a signal change: the waiting batch goes then.
    effect(
      () => {
        if (!(options.held?.() ?? false)) {
          untracked(() => this.flush());
        }
      },
      { injector },
    );
    injector.get(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      events.unsubscribe();
      catchUp?.unsubscribe();
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    });
  }

  private schedule(): void {
    if (this.timer !== null || this.due) {
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = null;
      this.due = true;
      this.flush();
    }, LIVE_GATHER_MS);
  }

  private flush(): void {
    if (!this.due || this.running || this.destroyed) {
      return;
    }
    untracked(() => {
      if (this.options.held?.() ?? false) {
        return;
      }
      this.due = false;
      // Taken before the check: a check that throws must not leave the batch behind to throw again on every next one.
      const gathered = this.pending;
      const catchUp = this.pendingCatchUp;
      this.pending = [];
      this.pendingCatchUp = false;
      const events = gathered.filter((event) => this.counts(event));
      if (events.length === 0 && !catchUp) {
        return;
      }
      this.running = true;
      let result: Promise<unknown> | void;
      try {
        result = this.options.run({ events, catchUp });
      } catch {
        result = undefined;
      }
      let ended = false;
      const end = () => {
        if (ended) {
          return;
        }
        ended = true;
        clearTimeout(limit);
        this.running = false;
        // What came during the action: one follow-up, once its own gathering time has passed.
        this.flush();
      };
      const limit = setTimeout(end, LIVE_RUN_TIMEOUT_MS);
      void Promise.resolve(result)
        .catch(() => undefined)
        .finally(end);
    });
  }

  /** The screen's own-change rule for one event; one that throws skips that event only (live updates T3). */
  private counts(event: E): boolean {
    try {
      return this.options.counts?.(event) ?? true;
    } catch {
      return false;
    }
  }
}
