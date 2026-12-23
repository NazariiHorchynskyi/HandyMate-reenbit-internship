import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  distinctUntilChanged,
  filter,
  fromEvent,
  interval,
  map,
  merge,
  startWith,
  switchMap,
} from 'rxjs';
import { NotificationsClient } from '../../api/generated/api-client';

/** How often the bell's dot is read while the app is visible. */
export const NOTIFICATION_DOT_REFRESH_MS = 60 * 1000;

/**
 * Whether the bell shows a red dot (Story 6.7, Design Note 6.7-T2, decisions A3 and B1): the Provider has a
 * notification they have not read. `ProviderShell` provides it, not root: it dies with the shell, so Sign out leaves
 * nothing for the next Provider, and it never reads on the sign-in screens. The header reads `hasNew`; the
 * Notifications screen calls `refresh()`.
 *
 * It reads `GET /api/notifications/has-new` on every `NavigationEnd` to another screen (a change of the query or the
 * fragment alone, such as a search typed into `?q=` or a tab in `?tab=`, is not one), when the app turns visible again,
 * and every 60 seconds while it is visible (no timer while it is hidden). The reads go through one `switchMap`, so only the latest
 * answer counts. A failed read changes nothing, and the next trigger reads again. `refresh()` drops a
 * read in flight, whose older answer is out of date, and reads again at once: the dot goes when nothing is unread, and
 * stays for a notification that arrived after the Notifications screen read its list, or when the read fails.
 */
@Injectable()
export class NotificationDotService {
  private readonly client = inject(NotificationsClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  private readonly current = signal(false);
  /** What the last read said; `false` until one says `true`. */
  readonly hasNew = this.current.asReadonly();

  /** A `refresh()`: a new read, which drops the one in flight. */
  private readonly refreshed = new Subject<void>();

  constructor() {
    const isVisible = () => this.document.visibilityState === 'visible';
    // Only the changes: the first value is not a trigger, but it starts the timer.
    const changes = fromEvent(this.document, 'visibilitychange').pipe(map(isVisible));
    const visible = changes.pipe(startWith(isVisible()));

    merge(
      this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event) => this.pathOf(event.urlAfterRedirects)),
        // The same screen with another `?q=` or `?tab=` is no new screen.
        distinctUntilChanged(),
      ),
      changes.pipe(filter((now) => now)),
      visible.pipe(switchMap((now) => (now ? interval(NOTIFICATION_DOT_REFRESH_MS) : EMPTY))),
      this.refreshed,
    )
      .pipe(
        // A failed read shows nothing and changes nothing.
        switchMap(() => this.client.getHasNewNotifications().pipe(catchError(() => EMPTY))),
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

  /** The Notifications screen marked its cards read, or found none: asks the server whether anything is still unread. */
  refresh(): void {
    this.refreshed.next();
  }
}
