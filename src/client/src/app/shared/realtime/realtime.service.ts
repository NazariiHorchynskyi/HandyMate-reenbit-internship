import { Injectable, signal } from '@angular/core';
import { EMPTY, Observable } from 'rxjs';
import { NotificationCreatedEvent } from './realtime-contract';

/** How long the connection stays open after the app is hidden: a short switch to another app costs no reconnect. */
export const REALTIME_HIDDEN_STOP_MS = 30_000;

/** How many `notificationId`s are remembered to drop a repeated event. */
export const REALTIME_SEEN_IDS = 50;

/**
 * Stub (live updates T2 tests first): the live updates of the Provider's app, a connection to T1's Provider hub whose
 * `NotificationCreated` makes the bell, the tabs of Estimates & Invoices and the open Notifications screen read again.
 * It connects to nothing yet.
 */
@Injectable()
export class RealtimeService {
  /** Each `NotificationCreated` once. */
  readonly notifications$: Observable<NotificationCreatedEvent> = EMPTY;
  /** Fires each time the hub connects, the first time too. */
  readonly catchUp$: Observable<void> = EMPTY;
  /** Whether the hub is connected now. */
  readonly connected = signal(false).asReadonly();
}
