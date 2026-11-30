import { Location } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Navigation,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  Router,
} from '@angular/router';
import { HISTORY_POSITION_KEY } from '../../shared/history/history-position';

export { HISTORY_POSITION_KEY };

/**
 * Knows whether the current browser history entry has an in-app screen before it, for ← Back in the screen header
 * (Design Note 1.6-T1, decision 2).
 *
 * Every in-app entry gets a position, kept in `history.state` so the browser brings it back on Back, Forward and
 * reload: the first entry this shell sees gets 0, a new entry the previous position + 1, a replaced entry keeps the
 * previous position. On `NavigationEnd` (the router has written the entry by then):
 * - the entry already has a position (browser Back or Forward, a reload): it is kept;
 * - a replaced entry (`replaceUrl`, which also covers the router's own syncs) or the first navigation this shell
 *   sees: the previous position, or 0;
 * - otherwise (a new entry): the previous position + 1.
 * A `skipLocationChange` navigation writes no entry and is ignored.
 *
 * The router keeps extra `history.state` keys on reload and popstate, and drops them on a new entry, so a stored
 * position always belongs to its entry. The service merges its key into the router's state and never replaces it.
 *
 * Provided by `ProviderShell`, which injects it when it is created, inside its first navigation, so that navigation's
 * `NavigationEnd` is seen. Created after a navigation has ended, it reads that navigation at once.
 */
@Injectable()
export class AppHistoryService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  private readonly current = signal<number | undefined>(undefined);

  /** The position of the current entry; `undefined` until the first navigation has ended. */
  readonly position = this.current.asReadonly();

  /**
   * Set from `Location.back()` until the navigation it starts ends: the position changes only then (popstate is
   * async), so a quick second tap would otherwise step back once more, past the shell's first entry.
   */
  private readonly goingBack = signal(false);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.goingBack.set(false);
      }
      if (event instanceof NavigationEnd) {
        this.record(this.router.lastSuccessfulNavigation());
      }
    });

    if (this.router.navigated && !this.router.getCurrentNavigation()) {
      this.record(this.router.lastSuccessfulNavigation());
    }
  }

  /**
   * Goes to the previous in-app screen with `Location.back()`, the same as the browser Back button. When there is
   * none (the screen was opened directly, reloaded as the first entry, or reached after sign-in), it opens
   * `fallbackUrl` (the screen's tab) in place of the current entry, so browser Back does not return to it.
   */
  back(fallbackUrl: string): void {
    if (this.goingBack()) {
      return;
    }
    if ((this.current() ?? 0) > 0) {
      this.goingBack.set(true);
      this.location.back();
    } else {
      void this.router.navigateByUrl(fallbackUrl, { replaceUrl: true });
    }
  }

  /** Opens `url` after a delete. Not built yet. */
  backTo(_url: string): void {
    throw new Error('not built');
  }

  private record(navigation: Navigation | null): void {
    if (!navigation || navigation.extras.skipLocationChange) {
      return;
    }

    const state = this.location.getState();
    const fields = isObject(state) ? state : {};
    const stored = fields[HISTORY_POSITION_KEY];
    if (typeof stored === 'number' && Number.isInteger(stored) && stored >= 0) {
      this.current.set(stored);
      return;
    }

    const previous = this.current();
    const position =
      previous === undefined || navigation.extras.replaceUrl ? (previous ?? 0) : previous + 1;
    this.current.set(position);
    this.location.replaceState(this.location.path(true), '', {
      ...fields,
      [HISTORY_POSITION_KEY]: position,
    });
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
