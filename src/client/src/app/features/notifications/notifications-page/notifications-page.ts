import { DOCUMENT, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { filter, firstValueFrom, fromEvent, startWith, take } from 'rxjs';
import { NotificationResponse } from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { openingStateOf } from '../../../shared/history/opening-state';
import { NotificationDotService } from '../../../shared/notifications/notification-dot.service';
import {
  FROM_NOTIFICATIONS_STATE,
  notificationsTabOf,
} from '../../../shared/notifications/notifications-origin';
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

/** `GET /api/notifications`: on its way, answered with the unread cards, or failed. */
type NotificationsState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly notifications: readonly NotificationResponse[] }
  | { readonly kind: 'failed' };

/**
 * The Notifications screen at `/notifications` (Story 6.7; `layouts/notifications/`; Design Note 6.7-T2): what the
 * Customers answered and paid since the Provider last looked, as plain cards (`NotificationCard`), newest first as the
 * server sends them.
 *
 * - **Two calls (BUG-057).** `GET /api/notifications` returns the unread notifications and changes nothing; the page sends it
 *   from its constructor, and **Try again** is the only repeat. Once the cards are drawn and the app is visible (a list that
 *   arrives in the background waits for the return), `POST /api/notifications/read` marks exactly those cards read. It goes
 *   on after the page is left. Its `204` calls `NotificationDotService.refresh()`: a fresh read of `has-new` turns the
 *   bell's dot off, or keeps it for a notification that arrived after the list. If it fails, the cards stay with no error,
 *   the dot stays, and the same cards show next time. An empty list marks nothing and only refreshes the dot.
 * - **Header.** "‹ <tab>" to the tab the bell was tapped on (router state, `notificationsTabOf`), that tab marked in
 *   the bottom menu (`setActiveTab`), no bell. Opened with no state (a reload, a typed URL): "‹ Home" and Home. The
 *   header is given back when the page is left.
 * - **States** by `ScreenState` (the centred error): the skeleton, "No new notifications." with the bell icon, the
 *   cards, "Couldn't load." with Try again.
 * - **"Today" and "Yesterday"** count from the Provider's date, read again at midnight (a timer, at most an hour
 *   long, as Home), so a screen left open overnight moves its cards to "Yesterday" (6.7-T2 PR review).
 * - **See all estimates & invoices** in `StickyActionBar` in every state, inactive (`aria-disabled`, no `href`) while
 *   the list is on its way (Story 6.7).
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
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);

  private readonly state = signal<NotificationsState>({ kind: 'loading' });
  /** Only the answer to the latest call is shown. */
  private latestCall = 0;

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
   * What the page's one `role="status"` region says once the answer is there, so a screen reader hears that the list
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

  /** The list is on its way: See all is inactive. */
  protected readonly loading = computed(() => this.state().kind === 'loading');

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

    void this.load();
  }

  protected tryAgain(): void {
    this.state.set({ kind: 'loading' });
    void this.load();
  }

  /** Reads the list: from the constructor, and again only from Try again. Changes nothing on the server. */
  private async load(): Promise<void> {
    const call = ++this.latestCall;
    let next: NotificationsState;
    try {
      const answer = await firstValueFrom(this.service.read());
      next = { kind: 'loaded', notifications: answer.notifications };
    } catch {
      next = { kind: 'failed' };
    }
    if (call !== this.latestCall || this.destroyRef.destroyed) {
      return;
    }
    this.state.set(next);
    if (next.kind === 'loaded') {
      if (next.notifications.length > 0) {
        this.markReadOnceSeen(next.notifications.map((notification) => notification.id));
      } else {
        // Read on another device meanwhile: the dot must not stay on over "No new notifications."
        this.dot.refresh();
      }
    }
  }

  /** Marks `ids` read once their cards are drawn and the app is visible; never when the page is left before that. */
  private markReadOnceSeen(ids: string[]): void {
    const seen = () =>
      fromEvent(this.document, 'visibilitychange')
        .pipe(
          startWith(null),
          filter(() => this.document.visibilityState === 'visible'),
          take(1),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe(() => void this.markRead(ids));
    afterNextRender({ read: seen }, { injector: this.injector });
  }

  /** Not tied to the page: leaving it does not cancel the request, and the dot (the shell's) still goes. */
  private async markRead(ids: string[]): Promise<void> {
    try {
      await firstValueFrom(this.service.markRead(ids), { defaultValue: undefined });
      this.dot.refresh();
    } catch {
      // The cards stay, the dot stays, and the same cards show next time.
    }
  }
}

/** The minutes since midnight of an `HH:mm` time. */
function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}
