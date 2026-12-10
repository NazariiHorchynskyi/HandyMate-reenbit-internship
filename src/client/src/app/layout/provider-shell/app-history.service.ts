import { Location } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Navigation,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
} from '@angular/router';
import { AppHistory } from '../../shared/history/app-history';
import { HISTORY_POSITION_KEY, OVERLAY_REPLACED_KEY } from '../../shared/history/history-position';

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
 * - otherwise (a new entry): the previous position + 1. A `replaceUrl` navigation whose `state` has
 *   `OVERLAY_REPLACED_KEY` counts as a new entry too: it replaces the entry of a sheet (`OverlayHistory`), which was
 *   added with no router navigation, so the previous position is the screen under the sheet.
 * A `skipLocationChange` navigation writes no entry and is ignored.
 *
 * The router keeps extra `history.state` keys on reload and popstate, and drops them on a new entry, so a stored
 * position always belongs to its entry. The service merges its key into the router's state and never replaces it.
 *
 * It also remembers the URL of each position it records (Design Note 3.6-T2, decision E2): a replaced entry overwrites
 * its position, a new one drops every position after it. Only what this app instance saw is known: after a reload the
 * URLs of the earlier entries are not. `backTo(url)` uses them. `ProviderShell` also provides it as `APP_HISTORY`
 * (`shared/history/app-history.ts`), the only way features reach it.
 *
 * Provided by `ProviderShell`, which injects it when it is created, inside its first navigation, so that navigation's
 * `NavigationEnd` is seen. Created after a navigation has ended, it reads that navigation at once.
 */
@Injectable()
export class AppHistoryService implements AppHistory {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  private readonly current = signal<number | undefined>(undefined);

  /** The position of the current entry; `undefined` until the first navigation has ended. */
  readonly position = this.current.asReadonly();

  /**
   * Set from `Location.back()` (or `backTo`'s replace) until the navigation it starts ends: the position changes only
   * then (popstate is async), so a quick second tap would otherwise step back once more, past the shell's first entry.
   * Only a navigation that started after it was set clears it: one already on its way, or the same-URL step of an
   * overlay entry in between, does not.
   */
  private readonly goingBack = signal(false);
  /** The id of the last navigation that had started when `goingBack` was set. */
  private goingBackAfter = 0;
  /** The id of the last navigation that started. */
  private lastStarted = 0;
  /** What `backTo` waits for: the outcome of the navigation it started. */
  private backToDone: ((navigated: boolean) => void) | null = null;

  /** The URL (path, query and fragment) of each history position this app instance recorded; holes are unknown. */
  private readonly urls: (string | undefined)[] = [];

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.lastStarted = Math.max(this.lastStarted, event.id);
      }
      if (
        (event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError ||
          event instanceof NavigationSkipped) &&
        this.goingBack() &&
        event.id > this.goingBackAfter
      ) {
        this.goingBack.set(false);
        this.backToDone?.(event instanceof NavigationEnd);
        this.backToDone = null;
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
      this.startGoingBack();
      this.location.back();
    } else {
      void this.router.navigateByUrl(fallbackUrl, { replaceUrl: true });
    }
  }

  /**
   * Opens the screen at `url` (a path such as `/jobs`) when the current screen can't stay, such as a Job that was just
   * deleted (Design Note 3.6-T2, decision E2): `Location.back()` when the entry before is that screen (its path, with
   * any query or fragment; with `steps`, the entry that many before), so there is no second entry of it; else `url` in place of the current entry, so browser
   * Back never returns to it (opened directly, after a reload, or from another screen). A second call before the first
   * has ended does nothing, as for `back`. Give back any history entry an overlay added before calling it.
   *
   * Resolves `true` when the navigation it started ends, `false` when it is cancelled, fails or is skipped, and at
   * once when a Back is already on its way, so the caller can stay usable when its screen was not left.
   */
  backTo(url: string, steps = 1): Promise<boolean> {
    if (this.goingBack()) {
      return Promise.resolve(false);
    }
    const done = new Promise<boolean>((resolve) => (this.backToDone = resolve));
    this.startGoingBack();
    const position = this.current() ?? 0;
    const count = Math.max(1, Math.floor(steps));
    const before = position >= count ? this.urls[position - count] : undefined;
    if (before !== undefined && pathOf(before) === pathOf(url)) {
      if (count === 1) {
        this.location.back();
      } else {
        this.location.historyGo(-count);
      }
    } else {
      // A failed navigation also emits `NavigationError`, which settles `done`; the promise's own rejection is not needed.
      this.router.navigateByUrl(url, { replaceUrl: true }).catch(() => undefined);
    }
    return done;
  }

  private startGoingBack(): void {
    this.goingBack.set(true);
    this.goingBackAfter = this.lastStarted;
  }

  private record(navigation: Navigation | null): void {
    if (!navigation || navigation.extras.skipLocationChange) {
      return;
    }

    const state = this.location.getState();
    const fields = isObject(state) ? state : {};
    const stored = fields[HISTORY_POSITION_KEY];
    const url = this.location.path(true);
    if (typeof stored === 'number' && Number.isInteger(stored) && stored >= 0) {
      // Back, Forward or a reload: the entry is the one at that position, and those after it stay.
      this.current.set(stored);
      this.urls[stored] = url;
      return;
    }

    const previous = this.current();
    const replaced =
      navigation.extras.replaceUrl === true &&
      !(
        isObject(navigation.extras.state) && navigation.extras.state[OVERLAY_REPLACED_KEY] === true
      );
    const position = previous === undefined ? 0 : replaced ? previous : previous + 1;
    this.current.set(position);
    if (previous === undefined || !replaced) {
      // A new entry: the browser has dropped every entry after the previous one.
      this.urls.length = position;
    }
    this.urls[position] = url;
    this.location.replaceState(this.location.path(true), '', {
      ...fields,
      [HISTORY_POSITION_KEY]: position,
    });
  }
}

/** The path of a URL, without its query and fragment. */
function pathOf(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
