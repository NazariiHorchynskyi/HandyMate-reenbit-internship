import { Location } from '@angular/common';
import { DestroyRef, Injector, PendingTasks, inject } from '@angular/core';
import {
  NavigationBehaviorOptions,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
} from '@angular/router';
import { filter, of, take, timeout } from 'rxjs';
import { OVERLAY_REPLACED_KEY, positionOf } from './history-position';

/**
 * How long `exit()` waits for the router to answer its step back. The router answers at once today (`NavigationSkipped`
 * for an entry with the same URL); if a version of it ever stays silent, the page must not stay stuck leaving.
 */
export const OVERLAY_EXIT_FALLBACK_MS = 3000;

export interface OverlayHistoryOptions {
  /** The key added to `history.state` on the entry of what is open over the page. */
  readonly key: string;
  /** Something is still open over the page. */
  readonly isOpen: () => boolean;
  /**
   * Back from the page's entry: close what is on top, as Esc does. When something stays open (a changed form, a
   * dialog over it, a request on its way), the entry is added again.
   */
  readonly onBack: () => void;
  /**
   * History moved to another URL while something was open (Back over several entries): the page is left, but its owner
   * may live on (a shell service), so it must close what it shows. The entry is already forgotten; write no history.
   */
  readonly onAway?: () => void;
}

/**
 * One browser history entry for what opens over a page (a form, a menu, a dialog), so the phone's Back closes it and
 * leaves the page as it was (Design Notes 2.4-T5c and 3.1-T2c, taken from My Items). Create it in an injection context,
 * when the page or service starts: the entry is added with the same URL as the page, marked in `history.state`, so a
 * reload on it can be told. The marker's value is `true`.
 *
 * - `enter()` adds the entry when something opens (once, however many things open over each other).
 * - `leave()` goes back over the entry when the last of them closes another way than Back; the `popstate` that
 *   follows is its own and is ignored.
 * - Back pops the entry and calls `onBack`. If `isOpen()` is still true after it, the entry is added again.
 * - A marked entry with nothing open is stepped over in the direction of travel, so the next Back reaches the page
 *   and Forward still reaches what came after it: back when the page starts on one (a reload, a restored tab) or
 *   reaches it by Back, forward when it is reached by Forward (told by the shell's history position; back when that is
 *   unknown, or when the entry is the one the page left last, which has nothing after it).
 * - A history move to another URL while something is open (Back over several entries) only forgets the entry.
 * - `release()` forgets the entry with no history move: the caller replaces it, navigating with the extras it returns
 *   (`replaceUrl` and the `OVERLAY_REPLACED_KEY` mark, so the shell's history counts the screen as a new entry).
 * - `exit()` goes back over the entry before the page leaves by a navigation of its own, and resolves once the router
 *   has handled that step back, so the router's late answer to it never undoes the next navigation (the new
 *   Estimate form, Design Note 4.1-T2 build, decision 4). The app is kept unstable until then. When the router stays
 *   silent, it resolves after `OVERLAY_EXIT_FALLBACK_MS` anyway, so the page never stays stuck leaving.
 * - Leaving the page never writes history.
 */
export class OverlayHistory {
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly options: OverlayHistoryOptions;

  /** The history entry of what is open over the page is the current one. */
  private entry = false;
  /** The URL of that history entry. */
  private entryUrl = '';
  /** This page's last overlay entry is right after the current one, with nothing after it (the page left it). */
  private trailingEntry = false;
  /** The shell's history position of the current entry, when known. */
  private position: number | undefined;
  /** The next `popstate` is the page's own `back()` or `forward()`. */
  private ownMove = false;

  constructor(options: OverlayHistoryOptions) {
    this.options = options;
    this.position = positionOf(this.location.getState());
    const subscription = this.location.subscribe((event) => this.onPopState(event.state));
    // The page starts on an overlay's entry (a reload with it open): nothing is open, so it steps over it.
    if (this.isMarked(this.location.getState())) {
      this.stepBack();
    }
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
  }

  /** Something opens over the page: it gets a history entry, unless what it replaces has one. */
  enter(): void {
    if (!this.entry) {
      this.push();
    }
  }

  /** Something over the page closed: when nothing is left open, the page goes back over its entry. */
  leave(): void {
    if (this.entry && !this.options.isOpen()) {
      this.entry = false;
      this.trailingEntry = true;
      this.stepBack();
    }
  }

  /**
   * The entry is being replaced by the caller: it is forgotten, and nothing is written. Navigate with the returned extras
   * (`router.navigateByUrl(url, history.release())`): `replaceUrl` and the `OVERLAY_REPLACED_KEY` mark, which tells
   * `AppHistoryService` the entry was the overlay's, added with no router navigation.
   */
  release(): NavigationBehaviorOptions {
    this.entry = false;
    this.trailingEntry = false;
    return { replaceUrl: true, state: { [OVERLAY_REPLACED_KEY]: true } };
  }

  /**
   * The page is about to leave by its own navigation (close, or open another screen with `replaceUrl`): when it holds
   * an entry, it steps back over it and resolves after the router has handled that `popstate` (it does so in a task of
   * its own), or after `OVERLAY_EXIT_FALLBACK_MS` when no answer comes; else it resolves at once.
   */
  exit(): Promise<void> {
    if (!this.entry) {
      return Promise.resolve();
    }
    this.entry = false;
    this.trailingEntry = true;
    const router = this.injector.get(Router);
    const done = this.injector.get(PendingTasks).add();
    return new Promise<void>((resolve) => {
      router.events
        .pipe(
          filter(
            (event) =>
              event instanceof NavigationEnd ||
              event instanceof NavigationCancel ||
              event instanceof NavigationError ||
              event instanceof NavigationSkipped,
          ),
          take(1),
          timeout({
            first: OVERLAY_EXIT_FALLBACK_MS,
            with: () => {
              this.onSilentExit();
              return of(null);
            },
          }),
        )
        .subscribe(() => {
          done();
          resolve();
        });
      this.stepBack();
    });
  }

  /**
   * `exit()` got no router answer in time. The step back is no longer waited for, so the next `popstate` is the
   * Provider's own. When history did not move at all (the overlay's entry is still the current one), the page still
   * holds it: `enter()` adds no second one, and the next Back closes as from that entry.
   */
  private onSilentExit(): void {
    this.ownMove = false;
    if (this.isMarked(this.location.getState())) {
      this.entry = true;
      this.trailingEntry = false;
    }
  }

  /** A history entry for what is open over the page: the same URL, the router's state kept, the marker added. */
  private push(): void {
    const state = this.location.getState();
    this.position = positionOf(state);
    this.entryUrl = this.location.path(true);
    this.location.go(this.location.path(), '', {
      ...(typeof state === 'object' && state !== null ? state : {}),
      [this.options.key]: true,
    });
    this.entry = true;
    // The new entry has replaced any entries after the current one.
    this.trailingEntry = false;
  }

  private stepBack(): void {
    this.ownMove = true;
    this.location.back();
  }

  private stepForward(): void {
    this.ownMove = true;
    this.location.forward();
  }

  private isMarked(state: unknown): boolean {
    return (
      typeof state === 'object' &&
      state !== null &&
      (state as Record<string, unknown>)[this.options.key] === true
    );
  }

  private onPopState(state: unknown): void {
    const from = this.position;
    this.position = positionOf(state);
    if (this.ownMove) {
      this.ownMove = false;
      return;
    }
    if (this.entry && this.location.path(true) !== this.entryUrl) {
      // A move to another URL (Back over several entries): the router leaves the page; nothing to write.
      this.entry = false;
      this.options.onAway?.();
      return;
    }
    const marked = this.isMarked(state);
    if (this.entry && !marked) {
      // Back from the page's entry: what is on top closes, as Esc. What stays open gets the entry back.
      this.entry = false;
      this.options.onBack();
      if (this.options.isOpen()) {
        this.push();
      } else {
        this.trailingEntry = true;
      }
    } else if (!this.entry && marked) {
      // An entry with nothing open behind it: nothing to show there, so on in the direction of travel. The marked
      // entry has the position of the entry before it, so Forward arrives from the same or a lower position.
      const forward =
        !this.trailingEntry && from !== undefined && this.position !== undefined
          ? from <= this.position
          : false;
      if (forward) {
        this.stepForward();
      } else {
        this.stepBack();
      }
    }
  }
}
