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
  untracked,
} from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { isGone, isNotFound } from '../../../api/api-errors';
import { API_BASE_URL } from '../../../api/generated/api-client';
import { REALTIME_CONNECTION } from '../../realtime/realtime-connection';
import { CustomerDocumentKind } from '../../realtime/realtime-contract';
import { CustomerLiveConnection, customerHubUrlOf } from './customer-live-connection';

/** How often a Customer's page asks whether its document changed while it shows (Design Note 4.7-T2, decision 3). */
export const VERSION_CHECK_INTERVAL_MS = 60_000;

/**
 * The check's timer (and the Customer hub's connection) stops after this long with no activity on the page (no tap, key,
 * wheel or return to the tab), so a tab left open does not ask all day; the next activity checks at once and starts it
 * again.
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
  /** The document for the Customer hub (live updates T4); without it, or with no connection factory (specs), it only polls. */
  readonly live?: CustomerLiveSource;
}

/**
 * The version check of a Customer's page (Design Note 5.9-T2, decision 3; moved out of the Estimate page of 4.7-T2):
 * provided by the page, so it lives exactly as long as the page.
 *
 * While a document shows and the tab is visible, it asks for the version every 60 seconds and when the tab comes back
 * into view, one check at a time (a return to the tab, a tap after idle or a live trigger while one is on its way runs
 * one more right after it). The timer stops while the source is `paused` (the banner is up) and after 60 minutes
 * with no tap, key, wheel or return to the tab; `wake()` (the page's activity) or the next return checks at once and
 * starts it again. Each check reports the version to `found`, a `404` or `410` to `ended`, and any other failure to no
 * one (the next check tries again). It keeps no version: the page does.
 *
 * **Live (Design Note live updates T4).** With a `live` source and a connection factory, it also keeps a connection to T1's
 * Customer hub (`CustomerLiveConnection`) while a document shows, the tab is visible (or hidden for less than 30 s) and
 * the page is not idle; the library loads only then. Each `Watch` answer runs one check (true: a change may have come
 * before the hub joined; false: the page polls on, with no new connection). `VersionChanged` with `null`, or with a
 * version above the one shown and above the last one acted on, runs one check while the tab is visible; anything else
 * does nothing; one that comes while a check is on its way runs one more check after it. While the hub watches, the
 * timer checks every 10 minutes instead of 60 seconds, for a link that expires by time; after a check that failed (not
 * `404` or `410`) it checks every 60 seconds until one works, and an event already acted on checks again. The idle count goes on while the
 * banner is up, so a tab left open with it also closes its connection after 60 minutes. After a failed start or a closed
 * connection, the return to the tab or a tap after idle connects again.
 */
@Injectable()
export class CustomerVersionWatch {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly factory = inject(REALTIME_CONNECTION);
  private readonly apiBaseUrl = inject(API_BASE_URL, { optional: true }) ?? '';

  /** What the watch asks about, once `start` has run. */
  private readonly source = signal<CustomerVersionSource | null>(null);

  /** A check is on its way: no other starts until it answers. */
  private readonly checking = signal(false);

  /** The tab is in view. */
  private readonly visible = signal(this.isVisible());

  /** Timer time since the last activity on the page; at `IDLE_STOP_MS` the timer stops. */
  private readonly quietMs = signal(0);

  /** Timer time since the last check started: a check runs once it reaches the interval of the moment. */
  private sinceCheckMs = 0;

  /** A check was asked for while one was on its way: one more check follows it. */
  private recheck = false;

  /** The last check failed with no `404` or `410` (429, 5xx, no network): the timer checks every 60 seconds until one works. */
  private lastCheckFailed = false;

  /** No activity for `IDLE_STOP_MS`: the timer has stopped until the next one. */
  private readonly idle = signal(false);

  /**
   * The timer beats every 60 seconds: a document shows, the tab is in view and the page is not idle. It counts the idle
   * time also while the banner is up (`paused`), when it checks nothing.
   */
  private readonly polling = computed(() => {
    const source = this.source();
    return source !== null && source.shown() !== null && this.visible() && !this.idle();
  });

  /** The Customer hub's connection, when the source is live and live updates are on. */
  private live: CustomerLiveConnection | null = null;

  /** The hub watches the document now: the timer slows to `LIVE_CHECK_INTERVAL_MS`. */
  private readonly liveConnected = signal(false);

  /** The tab is in view, or was hidden less than `LIVE_HIDDEN_STOP_MS` ago: the connection may stay. */
  private readonly liveVisible = signal(this.isVisible());
  private hiddenTimer: ReturnType<typeof setTimeout> | null = null;

  /** The highest version an event has run a check for: a repeat runs none. */
  private lastEventVersion = -1;

  /** The connection is wanted: a document shows, the tab is (nearly) in view and the page is not idle. */
  private readonly liveWanted = computed(() => {
    const source = this.source();
    return source !== null && source.shown() !== null && this.liveVisible() && !this.idle();
  });

  /** Starts watching for `source`: the tab's visibility listener, the timer and the connection, all ended when the page goes. */
  start(source: CustomerVersionSource): void {
    if (this.source()) {
      return;
    }
    this.source.set(source);

    if (source.live && this.factory) {
      this.live = new CustomerLiveConnection(
        this.factory,
        customerHubUrlOf(this.apiBaseUrl),
        source.live.kind,
        source.live.token,
        {
          watching: (watching) => this.liveConnected.set(watching),
          // Either answer: one check (a change before the hub joined, or the page polls on). A new connection gets no
          // replay, so the versions acted on before it no longer count.
          watched: () => {
            this.lastEventVersion = -1;
            this.requestCheck();
          },
          changed: (version) => this.onVersionChanged(version),
        },
      );
    }

    const onVisibilityChange = () => {
      const visible = this.isVisible();
      this.visible.set(visible);
      if (visible) {
        this.cancelHiddenStop();
        this.liveVisible.set(true);
        this.quietMs.set(0);
        this.idle.set(false);
        this.requestCheck();
        this.live?.nudge();
      } else if (this.live) {
        this.cancelHiddenStop();
        this.hiddenTimer = setTimeout(() => {
          this.hiddenTimer = null;
          this.liveVisible.set(false);
        }, LIVE_HIDDEN_STOP_MS);
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
      this.cancelHiddenStop();
      this.live?.destroy();
    });

    // The timer beats only while `polling`; it stops when that ends and on destroy. A change of the connection does not
    // start it over, so the idle count keeps going on a connection that drops and comes back.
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

    // The connection follows the same rules: it starts and stops with them (the network, outside Angular).
    if (this.live) {
      effect(
        () => {
          const wanted = this.liveWanted();
          untracked(() => this.live?.want(wanted));
        },
        { injector: this.injector },
      );
    }
  }

  /**
   * A tap, a key or the wheel on the page: the idle count starts again, and a watch that had gone idle checks at once,
   * starts its timer and connects again.
   */
  wake(): void {
    this.quietMs.set(0);
    if (this.idle()) {
      this.idle.set(false);
      this.requestCheck();
      this.live?.nudge();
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
    this.sinceCheckMs = 0;
    try {
      const version = await firstValueFrom(source.read());
      if (this.destroyRef.destroyed) {
        return;
      }
      this.lastCheckFailed = false;
      source.found(version);
    } catch (error) {
      if (this.destroyRef.destroyed) {
        return;
      }
      if (isNotFound(error) || isGone(error)) {
        if (source.shown() !== null) {
          source.ended(error);
        }
      } else {
        // 429, 5xx, no network: the next timer check comes in 60 seconds, and an event already acted on checks again.
        this.lastCheckFailed = true;
        this.lastEventVersion = -1;
      }
    } finally {
      this.checking.set(false);
      if (this.recheck && !this.destroyRef.destroyed) {
        this.recheck = false;
        void this.check();
      }
    }
  }

  /**
   * `VersionChanged` from the hub: `null` (deleted) or a version above the one shown and above the last one acted on runs
   * one check; anything else, and any event while the tab is hidden (its return checks), does nothing.
   */
  private onVersionChanged(version: number | null): void {
    const shown = this.source()?.shown() ?? null;
    if (this.destroyRef.destroyed || shown === null || !this.isVisible()) {
      return;
    }
    if (version !== null) {
      if (version <= shown || version <= this.lastEventVersion) {
        return;
      }
      this.lastEventVersion = version;
    }
    this.requestCheck();
  }

  /**
   * A check now, or, while one is on its way, one more right after it: the read on its way may answer the version before
   * the change this asks about (the `Watch` answer, the return to the tab, a tap after idle, an event).
   */
  private requestCheck(): void {
    if (this.checking()) {
      this.recheck = true;
      return;
    }
    void this.check();
  }

  /**
   * One beat of the timer: a check once the interval has passed since the last one (60 seconds, or 10 minutes while the
   * hub watches and the last check worked) unless the banner is up, then idle once `IDLE_STOP_MS` has passed with no
   * activity.
   */
  private tick(): void {
    this.sinceCheckMs += VERSION_CHECK_INTERVAL_MS;
    const interval =
      this.liveConnected() && !this.lastCheckFailed
        ? LIVE_CHECK_INTERVAL_MS
        : VERSION_CHECK_INTERVAL_MS;
    if (this.sinceCheckMs >= interval && !this.source()?.paused()) {
      void this.check();
    }
    this.quietMs.update((quiet) => quiet + VERSION_CHECK_INTERVAL_MS);
    if (this.quietMs() >= IDLE_STOP_MS) {
      this.idle.set(true);
    }
  }

  private cancelHiddenStop(): void {
    if (this.hiddenTimer !== null) {
      clearTimeout(this.hiddenTimer);
      this.hiddenTimer = null;
    }
  }

  private isVisible(): boolean {
    return this.document.visibilityState !== 'hidden';
  }
}
