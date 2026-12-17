import { Injectable, signal } from '@angular/core';

/** How often the bell's dot is read while the app is visible. */
export const NOTIFICATION_DOT_REFRESH_MS = 60 * 1000;

/** Stub (6.7-T2 tests first): whether the bell shows a red dot. */
@Injectable()
export class NotificationDotService {
  private readonly current = signal(false);
  readonly hasNew = this.current.asReadonly();

  clear(): void {
    // Not implemented.
  }
}
