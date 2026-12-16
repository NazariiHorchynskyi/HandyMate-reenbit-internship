import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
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
 * - **One call.** `POST /api/notifications` returns the unread notifications and marks them read, so the page sends it
 *   once, from its constructor (never from a resolver, a guard or a timer), and **Try again** is the only repeat. A
 *   successful answer calls `NotificationDotService.clear()`: the bell's dot goes, and a read of `has-new` already on
 *   its way cannot bring it back. A failed answer clears nothing.
 * - **Header.** "‹ <tab>" to the tab the bell was tapped on (router state, `notificationsTabOf`), that tab marked in
 *   the bottom menu (`setActiveTab`), no bell. Opened with no state (a reload, a typed URL): "‹ Home" and Home. The
 *   header is given back when the page is left.
 * - **States** by `ScreenState` (the centred error): the skeleton, "No new notifications." with the bell icon, the
 *   cards, "Couldn't load." with Try again.
 * - **See all estimates & invoices** in `StickyActionBar` in every state: it opens `/more/estimates-and-invoices` in
 *   place of this entry (`replaceUrl`), so there is no way back to Notifications, with the state `{ from:
 *   'notifications' }` that gives that screen its "‹ More".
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
   * has loaded: "3 new notifications", "1 new notification" or "No new notifications."; nothing while it loads or
   * after a failed read (the error has its own alert).
   */
  protected readonly statusText = computed(() => {
    const state = this.state();
    if (state.kind !== 'loaded') {
      return '';
    }
    const count = state.notifications.length;
    if (count === 0) {
      return 'No new notifications.';
    }
    return count === 1 ? '1 new notification' : `${count} new notifications`;
  });

  /** The Provider's time zone, for the time of each card; the browser's until it is known. */
  protected readonly timeZone = computed(() => this.currentUser?.timeZoneId() ?? undefined);
  /** The Provider's date today, which "Today" and "Yesterday" count from. */
  protected readonly today = computed(() => {
    this.timeZone();
    return this.visitNow().date;
  });

  protected readonly seeAllState = FROM_NOTIFICATIONS_STATE;
  protected readonly skeletonCards = [0, 1, 2];

  constructor() {
    // The tab the bell was tapped on, from the router state of the navigation that opens this screen.
    const tab = notificationsTabOf(openingStateOf(inject(Router), inject(Location)));
    this.header.setBell(false);
    this.header.setBack({ label: tab.label, url: `/${tab.path}` });
    this.header.setActiveTab(tab.path);
    this.destroyRef.onDestroy(() => this.header.clear());

    void this.load();
  }

  protected tryAgain(): void {
    this.state.set({ kind: 'loading' });
    void this.load();
  }

  /** The one `POST /api/notifications`: from the constructor, and again only from Try again. */
  private async load(): Promise<void> {
    const call = ++this.latestCall;
    let next: NotificationsState;
    try {
      const answer = await firstValueFrom(this.service.read());
      // The server has marked these rows read, whether or not the page is still here: the dot is off.
      this.dot.clear();
      next = { kind: 'loaded', notifications: answer.notifications };
    } catch {
      next = { kind: 'failed' };
    }
    if (call === this.latestCall && !this.destroyRef.destroyed) {
      this.state.set(next);
    }
  }
}
