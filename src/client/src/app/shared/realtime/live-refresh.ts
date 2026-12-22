import { Injector, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** How long a screen gathers live events before it acts once: a Cancel job (two events) makes one read. */
export const LIVE_GATHER_MS = 300;

/** What a screen acts on: the events that counted, in the order they came, and whether a (re)connect asked for a read. */
export interface LiveBatch<E> {
  readonly events: readonly E[];
  /** The hub has just connected (`catchUp$`): nothing is replayed, so the screen reads once. */
  readonly catchUp: boolean;
}

export interface LiveRefreshOptions<E> {
  readonly events: Observable<E>;
  readonly catchUp?: Observable<void>;
  readonly held?: () => boolean;
  readonly counts?: (event: E) => boolean;
  readonly run: (batch: LiveBatch<E>) => Promise<unknown> | void;
}

/** The live refresh of one screen (live updates T3). Step 2: a stub that never acts until the build. */
export function liveRefresh<E>(options: LiveRefreshOptions<E>, injector = inject(Injector)): void {
  void options;
  void injector;
}
