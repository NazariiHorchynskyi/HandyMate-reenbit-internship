import { DOCUMENT, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, fromEvent, merge } from 'rxjs';
import { NotificationResponse, NotificationsResponse } from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { openingStateOf } from '../../../shared/history/opening-state';
import { NotificationDotService } from '../../../shared/notifications/notification-dot.service';
import {
  FROM_NOTIFICATIONS_STATE,
  notificationsTabOf,
} from '../../../shared/notifications/notifications-origin';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import { VISIT_NOW, provideVisitNow } from '../../../shared/time/visit-now';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../../shared/ui/screen-state/screen-state';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { NotificationCard } from '../notification-card/notification-card';
import { NotificationsService } from '../notifications.service';

const MINUTE_MS = 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
/**
 * The longest wait before "now" is read again: a time zone saved meanwhile, a change of the clock (DST) or a phone that
 * slept cannot keep "Today" wrong for longer (as Home).
 */
const MAX_TIMER_MINUTES = 60;

/** `POST /api/notifications`: on its way, answered with the unread cards, or failed. */
type NotificationsState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly notifications: readonly NotificationResponse[] }
  | { readonly kind: 'failed' };

/**
 * The Notifications screen at `/notifications` (Story 6.7; `layouts/notifications/`; Design Note 6.7-T2): what the
 * Customers answered and paid since the Provider last looked, as plain cards (`NotificationCard`), newest first as the
 * server sends them.
 *
 * - **One call at a time.** `POST /api/notifications` returns the unread notifications and marks them read, so the page
 *   sends it from its constructor (never from a resolver, a guard or a timer), again on **Try again**, and, with the
 *   shell's live updates (Design Note live updates T2, decision E2), once more for a `NotificationCreated` or each
 *   time the hub connects, while the cards are shown: that quiet call shows no skeleton, puts the new cards on top (skipping ids
 *   already shown) and ignores a failure (the rows stay unread, and the bell shows them after the Provider leaves). While the app is
 *   hidden it waits for the app to be visible: nobody would see the cards it marks read. Two
 *   calls never run at once, as a dropped answer would mark rows read the Provider never saw: events during a call ask
 *   for one follow-up call after it, not one each. A successful answer calls `NotificationDotService.clear()`: the
 *   bell's dot goes, and a read of `has-new` already on its way cannot bring it back. A failed answer clears nothing.
 * - **Header.** "‹ <tab>" to the tab the bell was tapped on (router state, `notificationsTabOf`), that tab marked in
 *   the bottom menu (`setActiveTab`), no bell. Opened with no state (a reload, a typed URL): "‹ Home" and Home. The
 *   header is given back when the page is left.
 * - **States** by `ScreenState` (the centred error): the skeleton, "No new notifications." with the bell icon, the
 *   cards, "Couldn't load." with Try again.
 * - **"Today" and "Yesterday"** count from the Provider's date, read again at midnight (a timer, at most an hour
 *   long, as Home), so a screen left open overnight moves its cards to "Yesterday" (6.7-T2 PR review).
 * - **See all estimates & invoices** in `StickyActionBar` in every state, inactive (`aria-disabled`, no `href`, but
 *   still a link that can have the focus, so a quiet call never takes the focus away) while
 *   any call is on its way, the quiet one too: leaving then would mark notifications read that the Provider never saw
 *   (6.7-T2 PR review).
 *   Otherwise it opens `/more/estimates-and-invoices` in place of this entry (`replaceUrl`), so there is no way back to
 *   Notifications, with the state `{ from: 'notifications' }` that gives that screen its "‹ More".
 */
@Component({
  selector: 'app-notifications-page',
  imports: [
    NotificationCard,
    RouterLink,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StickyActionBar,
  ],
  providers: [provideVisitNow()],
  templateUrl: './notifications-page.html',
  styleUrl: './notifications-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPage {
  private readonly service = inject(NotificationsService);
  private readonly dot = inject(NotificationDotService);
  private readonly header = inject(ScreenHeaderService);
  private readonly currentUser = inject(CurrentUserService, { optional: true });
  private readonly visitNow = inject(VISIT_NOW);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly document = inject(DOCUMENT);

  private readonly state = signal<NotificationsState>({ kind: 'loading' });
  /** A `POST` is on its way: no second one starts. */
  private readonly calling = signal(false);
  /** An event or a reconnect came during a call: one quiet call follows it. */
  private followUp = false;
  /** An event or a reconnect came while the app was hidden: one quiet call follows when it is visible. */
  private refreshOnVisible = false;

  protected readonly notifications = computed(() => {
    const state = this.state();
    return state.kind === 'loaded' ? state.notifications : [];
  });
  protected readonly screenState = computed<ScreenLoadState>(() => {
    const state = this.state();
    switch (state.kind) {
      case 'loading':
        return 'loading';
      case 'failed':
        return 'error';
      case 'loaded':
        return state.notifications.length === 0 ? 'empty' : 'content';
    }
  });

  /**
   * What the page's one `role="status"` region says once the answer is there (the total, also after new cards came on top), so a screen reader hears that the list
   * has loaded: "3 new notifications", "1 new notification" or "0 new notifications" (a count, as the other lists, not
   * the empty state's own "No new notifications.", which would be heard twice; 6.7-T2 PR review); nothing while it
   * loads or after a failed read (the error has its own alert).
   */
  protected readonly statusText = computed(() => {
    const state = this.state();
    if (state.kind !== 'loaded') {
      return '';
    }
    const count = state.notifications.length;
    return count === 1 ? '1 new notification' : `${count} new notifications`;
  });

  /** The Provider's time zone, for the time of each card; the browser's until it is known. */
  protected readonly timeZone = computed(() => this.currentUser?.timeZoneId() ?? undefined);
  /** Changed by the midnight timer, so "now" is read again. */
  private readonly tick = signal(0);
  /** The Provider's date today, which "Today" and "Yesterday" count from; read again at each `tick`. */
  protected readonly today = computed(() => {
    this.tick();
    this.timeZone();
    return this.visitNow().date;
  });

  /** A call is on its way (the quiet one too): See all is inactive. */
  protected readonly loading = computed(() => this.state().kind === 'loading' || this.calling());

  protected readonly seeAllState = FROM_NOTIFICATIONS_STATE;
  protected readonly skeletonCards = [0, 1, 2];

  constructor() {
    // The tab the bell was tapped on, from the router state of the navigation that opens this screen.
    const tab = notificationsTabOf(openingStateOf(inject(Router), inject(Location)));
    this.header.setBell(false);
    this.header.setBack({ label: tab.label, url: `/${tab.path}` });
    this.header.setActiveTab(tab.path);
    this.destroyRef.onDestroy(() => this.header.clear());

    // "Today" moves at midnight: a timer to the next one (at most an hour), armed again on each tick.
    effect((onCleanup) => {
      this.tick();
      const toMidnight = MINUTES_PER_DAY - minutesOf(this.visitNow().time);
      const timer = setTimeout(
        () => this.tick.update((value) => value + 1),
        Math.min(MAX_TIMER_MINUTES, Math.max(1, toMidnight)) * MINUTE_MS,
      );
      onCleanup(() => clearTimeout(timer));
    });

    if (this.realtime) {
      merge(this.realtime.notifications$, this.realtime.catchUp$)
        .pipe(takeUntilDestroyed())
        .subscribe(() => this.refresh());
      fromEvent(this.document, 'visibilitychange')
        .pipe(takeUntilDestroyed())
        .subscribe(() => {
          if (this.refreshOnVisible && this.isVisible()) {
            this.refresh();
          }
        });
    }

    void this.call({ quiet: false });
  }

  protected tryAgain(): void {
    if (this.calling()) {
      return;
    }
    this.state.set({ kind: 'loading' });
    void this.call({ quiet: false });
  }

  private isVisible(): boolean {
    return this.document.visibilityState === 'visible';
  }

  /**
   * A Customer answered, or the hub connected: one quiet call while the cards are shown, else after the call on its way;
   * in a hidden app, when it is visible again.
   */
  private refresh(): void {
    this.refreshOnVisible = !this.isVisible();
    if (this.refreshOnVisible) {
      return;
    }
    if (this.calling()) {
      this.followUp = true;
    } else if (this.state().kind === 'loaded') {
      void this.call({ quiet: true });
    }
  }

  /**
   * `POST /api/notifications`, one at a time. The first and Try again (`quiet` false) show the skeleton, then the cards or
   * the error; a quiet one puts the new cards on top and ignores a failure. A follow-up asked for meanwhile runs after it.
   */
  private async call({ quiet }: { readonly quiet: boolean }): Promise<void> {
    this.calling.set(true);
    let answer: NotificationsResponse | null;
    try {
      answer = await firstValueFrom(this.service.read());
      // The server has marked these rows read, whether or not the page is still here: the dot is off.
      this.dot.clear();
    } catch {
      answer = null;
    }
    if (this.destroyRef.destroyed) {
      return;
    }
    this.calling.set(false);

    if (answer === null) {
      if (!quiet) {
        this.state.set({ kind: 'failed' });
      }
    } else if (!quiet) {
      this.state.set({ kind: 'loaded', notifications: answer.notifications });
    } else {
      this.state.update((state) =>
        state.kind === 'loaded'
          ? { kind: 'loaded', notifications: newOnTop(answer.notifications, state.notifications) }
          : state,
      );
    }

    const followUp = this.followUp;
    this.followUp = false;
    if (followUp) {
      this.refresh();
    }
  }
}

/** The cards of `answer` that are not shown yet, on top of `shown`, both in the server's order. */
function newOnTop(
  answer: readonly NotificationResponse[],
  shown: readonly NotificationResponse[],
): readonly NotificationResponse[] {
  const known = new Set(shown.map((notification) => notification.id));
  return [...answer.filter((notification) => !known.has(notification.id)), ...shown];
}

/** The minutes since midnight of an `HH:mm` time. */
function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}
