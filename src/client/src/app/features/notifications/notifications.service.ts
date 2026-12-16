import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { NotificationsResponse } from '../../api/generated/api-client';

/** Stub (6.7-T2 tests first): the Notifications screen's one call, `POST /api/notifications`. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  read(): Observable<NotificationsResponse> {
    throw new Error('Not implemented');
  }
}
