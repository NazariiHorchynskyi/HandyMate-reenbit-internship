import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  combineLatest,
  distinctUntilChanged,
  filter,
  fromEvent,
  interval,
  map,
  merge,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { HasNewNotificationsResponse, NotificationsClient } from '../../api/generated/api-client';
import { RealtimeService } from '../realtime/realtime.service';

/** How often the bell's dot is read while the app is visible. */
export const NOTIFICATION_DOT_REFRESH_MS = 60 * 1000;

/**
 * Whether the bell shows a red dot (Story 6.7, Design Note 6.7-T2, decisions A3 and B1): the Provider has a
 * notification they have not read. `ProviderShell` provides it, not root: it dies with the shell, so Sign out leaves
 * nothing for the next Provider, and it never reads on the sign-in screens. The header reads `hasNew`; the
 * Notifications screen calls `clear()`.
 *
 * It reads `GET /api/notifications/has-new` on every `NavigationEnd` to another screen (a change of the query or the
 * fragment alone, such as a search typed into `?q=` or a tab in `?tab=`, is not one), when the app turns visible again,
 * and every 60 seconds while it is visible (no timer while it is hidden). The reads go through one `switchMap`, so only the latest
 * answer counts. A failed read changes nothing, and the next trigger reads again. `clear()` turns the dot off and
 * cancels a read in flight, so an older answer cannot bring it back after the Notifications screen has read the rows.
 *
 * With the shell's live updates (Design Note live updates T2, decision 11): a `NotificationCreated` turns the dot on with
 * no read (it goes through the same `switchMap`, so a read in flight cannot turn it off again, and `clear()` still wins);
 * the 60-second timer runs only while the hub is not connected; each connect (the first, a restart, a reconnect) reads once, as nothing is
 * replayed. The reads on navigation and on return stay.
 */
@Injectable()
export class NotificationDotService {
  private readonly client = inject(NotificationsClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly realtime = inject(RealtimeService, { optional: true });

  private readonly current = signal(false);
  /** `false` until a read says `true`, and again after `clear()`. */
  readonly hasNew = this.current.asReadonly();

  /** A `clear()`: switches the reads to nothing, which cancels the one in flight. */
  private readonly cancelled = new Subject<void>();

  constructor() {
    const isVisible = () => this.document.visibilityState === 'visible';
    // Only the changes: the first value is not a trigger, but it starts the timer.
    const changes = fromEvent(this.document, 'visibilitychange').pipe(map(isVisible));
    const visible = changes.pipe(startWith(isVisible()));
    // The timer is the fallback for a missing connection: it runs only while visible and not connected.
    const connected = this.realtime ? toObservable(this.realtime.connected) : of(false);

    merge(
      this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event) => this.pathOf(event.urlAfterRedirects)),
        // The same screen with another `?q=` or `?tab=` is no new screen.
        distinctUntilChanged(),
        map(() => 'read' as const),
      ),
      changes.pipe(
        filter((now) => now),
        map(() => 'read' as const),
      ),
      combineLatest([visible, connected.pipe(distinctUntilChanged())]).pipe(
        switchMap(([now, live]) => (now && !live ? interval(NOTIFICATION_DOT_REFRESH_MS) : EMPTY)),
        map(() => 'read' as const),
      ),
      (this.realtime?.catchUp$ ?? EMPTY).pipe(map(() => 'read' as const)),
      (this.realtime?.notifications$ ?? EMPTY).pipe(map(() => 'event' as const)),
      this.cancelled.pipe(map(() => 'cancel' as const)),
    )
      .pipe(
        switchMap((action): Observable<HasNewNotificationsResponse> => {
          switch (action) {
            case 'cancel':
              return EMPTY;
            case 'event':
              // A Customer has just answered: new, with no read.
              return of({ hasNew: true });
            case 'read':
              // A failed read shows nothing and changes nothing.
              return this.client.getHasNewNotifications().pipe(catchError(() => EMPTY));
          }
        }),
        takeUntilDestroyed(),
      )
      .subscribe((answer) => this.current.set(answer.hasNew));
  }

  /** `url` without its query and fragment: the screen it shows. */
  private pathOf(url: string): string {
    const tree = this.router.parseUrl(url);
    tree.queryParams = {};
    tree.fragment = null;
    return this.router.serializeUrl(tree);
  }

  /** The Notifications screen has read the rows: no dot, and no read already on its way can bring it back. */
  clear(): void {
    this.cancelled.next();
    this.current.set(false);
  }
}
