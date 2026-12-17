import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { NotificationsClient, NotificationsResponse } from '../../api/generated/api-client';

/**
 * The Notifications screen's one call (`POST /api/notifications`, Story 6.7): it returns the unread notifications and
 * marks them read, so only the page's constructor and its Try again call it. Provided in root only, so a test's
 * `{ provide: NotificationsService, useValue }` is the one the page gets.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly client = inject(NotificationsClient);

  read(): Observable<NotificationsResponse> {
    return this.client.readNotifications();
  }
}
