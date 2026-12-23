import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { NotificationsClient, NotificationsResponse } from '../../api/generated/api-client';

/**
 * The Notifications screen's two calls (Story 6.7, BUG-057): `read` gets the unread notifications and changes nothing, and
 * `markRead` marks the ones that were on the screen read. Provided in root only, so a test's
 * `{ provide: NotificationsService, useValue }` is the one the page gets.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly client = inject(NotificationsClient);

  /** `GET /api/notifications`: the unread ones, newest first. */
  read(): Observable<NotificationsResponse> {
    return this.client.listNotifications();
  }

  /** `POST /api/notifications/read`: exactly `ids` become read; one that is read already or unknown is skipped. */
  markRead(ids: string[]): Observable<void> {
    return this.client.markNotificationsRead({ ids });
  }
}
