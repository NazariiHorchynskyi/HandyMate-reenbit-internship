import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Injectable,
  Injector,
  Signal,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { isGone, isNotFound } from '../../../api/api-errors';
import { CustomerDocumentKind } from '../../realtime/realtime-contract';

/** How often a Customer's page asks whether its document changed while it shows (Design Note 4.7-T2, decision 3). */
export const VERSION_CHECK_INTERVAL_MS = 60_000;

/**
 * The 60-second check stops after this long with no activity on the page (no tap, key, wheel or return to the tab),
 * so a tab left open does not ask all day; the next activity checks at once and starts it again.
 */
export const IDLE_STOP_MS = 60 * 60_000;

/**
 * While the Customer hub is connected, the check runs this often instead of every 60 seconds: only a link that expires
 * by time sends no event (Design Note live updates T4, decision 7).
 */
export const LIVE_CHECK_INTERVAL_MS = 10 * 60_000;

/** The connection to the Customer hub stops this long after the tab is hidden (Design Note live updates T4, decision 6). */
export const LIVE_HIDDEN_STOP_MS = 30_000;

/** The document of the link, for the Customer hub's `Watch` (Design Note live updates T4). */
export interface CustomerLiveSource {
  readonly kind: CustomerDocumentKind;
  /** The link's token, read when `Watch` is called. */
  readonly token: () => string;
}

/** What the watch asks about and whom it tells: given by the page that provides it, in `start`. */
export interface CustomerVersionSource {
  /** Asks the server for the version of the document (`GET …/{token}/version`). */
  readonly read: () => Observable<number>;
  /** The version of the document on screen, or `null` while none shows (loading or an end card): no check then. */
  readonly shown: Signal<number | null>;
  /** The "just updated" banner is up: the timer stops (it has nothing more to tell); a return to the tab still checks. */
  readonly paused: Signal<boolean>;
  /** A check read `version`; the page compares it with the one shown and keeps the highest seen. */
  readonly found: (version: number) => void;
  /** A check answered `404` or `410` while a document showed: the page shows its card. */
  readonly ended: (error: unknown) => void;
  /**
   * Stub (live updates T4 tests first): the document for the Customer hub; without it the watch only polls. Nothing
   * connects yet.
   */
  readonly live?: CustomerLiveSource;
}

/**
 * The version check of a Customer's page (Design Note 5.9-T2, decision 3; moved out of the Estimate page of 4.7-T2):
 * provided by the page, so it lives exactly as long as the page.
 *
 * While a document shows and the tab is visible, it asks for the version every 60 seconds and when the tab comes back
 * into view, one check at a time. The timer stops while the source is `paused` (the banner is up) and after 60 minutes
 * with no tap, key, wheel or return to the tab; `wake()` (the page's activity) or the next return checks at once and
 * starts it again. Each check reports the version to `found`, a `404` or `410` to `ended`, and any other failure to no
 * one (the next check tries again). It keeps no version: the page does.
 */
@Injectable()
export class CustomerVersionWatch {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  /** What the watch asks about, once `start` has run. */
  private readonly source = signal<CustomerVersionSource | null>(null);

  /** A check is on its way: no other starts until it answers. */
  private readonly checking = signal(false);

  /** The tab is in view. */
  private readonly visible = signal(this.isVisible());

  /** Timer checks since the last activity on the page; at `IDLE_STOP_MS` the timer stops. */
  private readonly quietChecks = signal(0);

  /** No activity for `IDLE_STOP_MS`: the timer has stopped until the next one. */
  private readonly idle = signal(false);

  /** The 60-second check runs: a document shows, the tab is in view, the source is not paused and the page not idle. */
  private readonly polling = computed(() => {
    const source = this.source();
    return (
      source !== null &&
      source.shown() !== null &&
      this.visible() &&
      !source.paused() &&
      !this.idle()
    );
  });

  /** Starts watching for `source`: the tab's visibility listener and the timer, both ended when the page goes. */
  start(source: CustomerVersionSource): void {
    if (this.source()) {
      return;
    }
    this.source.set(source);

    const onVisibilityChange = () => {
      const visible = this.isVisible();
      this.visible.set(visible);
      if (visible) {
        this.quietChecks.set(0);
        this.idle.set(false);
        void this.check();
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    this.destroyRef.onDestroy(() =>
      this.document.removeEventListener('visibilitychange', onVisibilityChange),
    );

    // The timer runs only while `polling`; it stops when that ends and on destroy.
    effect(
      (onCleanup) => {
        if (!this.polling()) {
          return;
        }
        const timer = setInterval(() => this.tick(), VERSION_CHECK_INTERVAL_MS);
        onCleanup(() => clearInterval(timer));
      },
      { injector: this.injector },
    );
  }

  /**
   * A tap, a key or the wheel on the page: the idle count starts again, and a watch that had gone idle checks at once
   * and starts its timer again.
   */
  wake(): void {
    this.quietChecks.set(0);
    if (this.idle()) {
      this.idle.set(false);
      void this.check();
    }
  }

  /**
   * Asks for the version once, now, unless a check is on its way, no document shows or the tab is hidden. A version is
   * reported to `found`; `404` or `410` to `ended` while a document still shows; any other failure changes nothing.
   */
  async check(): Promise<void> {
    const source = this.source();
    if (!source || this.checking() || source.shown() === null || !this.isVisible()) {
      return;
    }
    this.checking.set(true);
    try {
      const version = await firstValueFrom(source.read());
      if (this.destroyRef.destroyed) {
        return;
      }
      source.found(version);
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (source.shown() !== null && (isNotFound(error) || isGone(error))) {
        source.ended(error);
      }
    } finally {
      this.checking.set(false);
    }
  }

  /** One beat of the 60-second timer: a check, then idle once `IDLE_STOP_MS` has passed with no activity. */
  private tick(): void {
    void this.check();
    this.quietChecks.update((count) => count + 1);
    if (this.quietChecks() * VERSION_CHECK_INTERVAL_MS >= IDLE_STOP_MS) {
      this.idle.set(true);
    }
  }

  private isVisible(): boolean {
    return this.document.visibilityState !== 'hidden';
  }
}
