import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { Observable, Subject, distinctUntilChanged, filter, fromEvent, map } from 'rxjs';
import { API_BASE_URL } from '../../api/generated/api-client';
import { tokenAfterRefresh } from '../../auth/access-token';
import { AuthService } from '../../auth/auth.service';
import { REALTIME_CONNECTION, RealtimeConnection } from './realtime-connection';
import {
  CustomerDocumentKind,
  DOCUMENT_CHANGED_EVENT,
  DocumentChangedEvent,
  NOTIFICATION_CREATED_EVENT,
  NotificationCreatedEvent,
  PROVIDER_HUB_PATH,
  parseDocumentChanged,
  parseNotificationCreated,
} from './realtime-contract';

/** How long the connection stays open after the app is hidden: a short switch to another app costs no reconnect. */
export const REALTIME_HIDDEN_STOP_MS = 30_000;

/** How many `notificationId`s, and how many document changes, are remembered to drop a repeated event. */
export const REALTIME_SEEN_IDS = 50;

/**
 * The hub URL: `?ngsw-bypass=true` tells the Angular service worker to leave negotiate and Long Polling alone (a query
 * value needs no CORS preflight, unlike the header); the server ignores it.
 */
function hubUrlOf(apiBaseUrl: string): string {
  return `${apiBaseUrl}${PROVIDER_HUB_PATH}?ngsw-bypass=true`;
}

/**
 * The live updates of the Provider's app (Story 6.7, Design Note live updates T2): a connection to T1's Provider hub
 * whose `NotificationCreated` is a hint that makes the bell, the tabs of Estimates & Invoices and the open Notifications
 * screen read the REST endpoints they already use. `ProviderShell` provides it, not root: it dies with the shell, so
 * Sign out stops the connection and leaves nothing for the next Provider.
 *
 * - **Open only while the app is visible** (decision A2): it starts when the shell starts visible, or when the app turns
 *   visible; 30 s after the app is hidden it stops (visible again before that: nothing happens); a `pageshow` from the
 *   back/forward cache starts it again.
 * - **Reconnect:** SignalR's automatic delays after a drop. Once they gave up, or after a failed start (no network, a
 *   `401`), it does not try by itself: the next navigation to another screen or the next return to the app tries once.
 * - **The token** is the interceptor's: the valid one, else a refresh shared with every request, else sign-in opens and
 *   the start fails. A `401` (a token the server no longer takes, though it looks valid here) gets one refresh: on a
 *   start, with one more start in the same trigger; on an automatic reconnect, before its next try. A second `401` asks
 *   for no other refresh until the hub connects or the next trigger; a failed refresh opens sign-in. No loop.
 * - **Events:** `notifications$` gives each parsed `NotificationCreated` once (the last 50 ids are remembered), a
 *   payload that is not the contract is dropped. `documentChanges$` (live updates T3) gives each parsed `DocumentChanged`
 *   once (the last 50 kind, id, change and version are remembered; a `LinkGenerated` is never dropped, since a link
 *   generated again keeps the version); `documentChanges(kind, id)` and `jobChanges(jobId)`
 *   are its events of one document or of one Job's documents. `connected` says whether the hub is connected now (the bell's 60 s
 *   timer runs only while it is not); `catchUp$` fires each time the hub connects, the first time too, so the listeners
 *   read what came while it was not connected (nothing is replayed).
 * - **No connection is no error:** a library that does not load, or `REALTIME_CONNECTION` null, leaves the app polling
 *   as before, with nothing shown.
 */
@Injectable()
export class RealtimeService {
  private readonly factory = inject(REALTIME_CONNECTION);
  private readonly auth = inject(AuthService);
  private readonly apiBaseUrl = inject(API_BASE_URL, { optional: true }) ?? '';
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly events = new Subject<NotificationCreatedEvent>();
  /** Each new `NotificationCreated`, once. */
  readonly notifications$: Observable<NotificationCreatedEvent> = this.events.asObservable();

  private readonly documentEvents = new Subject<DocumentChangedEvent>();
  /** Each new `DocumentChanged` of the Provider's Estimates and Invoices, once. */
  readonly documentChanges$: Observable<DocumentChangedEvent> = this.documentEvents.asObservable();

  private readonly connects = new Subject<void>();
  /** The hub has just connected (the first start, a restart or a reconnect): read what came before it did. */
  readonly catchUp$: Observable<void> = this.connects.asObservable();

  private readonly isConnected = signal(false);
  /** The hub is connected now. */
  readonly connected = this.isConnected.asReadonly();

  /** The connection, built on the first start and kept: SignalR starts a stopped connection again. */
  private connection: Promise<RealtimeConnection | null> | null = null;
  /** A start is on its way: a second trigger adds nothing to it, unless a stop has broken it. */
  private starting = false;
  /** The stop of a hidden app came during the start on its way, which will fail. */
  private startBroken = false;
  /** The app came back while a broken start was still ending: one more start follows it. */
  private startAgain = false;
  /** A start was asked for while the connection was still stopping: it follows the close. */
  private startAfterClose = false;
  /** The library did not load: no more tries until the shell starts again. */
  private unavailable = false;
  private hiddenTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly seenIds: string[] = [];
  private readonly seenChanges: string[] = [];

  /** The token the connection was last given. */
  private sentToken: string | null = null;
  /** The token the server answered `401` to: it is not sent again. */
  private rejectedToken: string | null = null;
  /** The one refresh after a `401` was used; a connect or the next trigger gives a new one. */
  private refreshedAfterRejection = false;

  constructor() {
    if (this.factory === null) {
      return;
    }

    fromEvent(this.document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => (this.isVisible() ? this.onVisible() : this.onHidden()));
    fromEvent<PageTransitionEvent>(this.document.defaultView ?? window, 'pageshow')
      .pipe(
        filter((event) => event.persisted),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        // A page restored in the background keeps its 30 s stop.
        if (this.isVisible()) {
          this.onVisible();
        }
      });
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event) => this.pathOf(event.urlAfterRedirects)),
        // The same screen with another `?q=` or `?tab=` is no new screen.
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.start());

    this.destroyRef.onDestroy(() => this.onDestroy());

    void this.start();
  }

  /** The changes of one document. */
  documentChanges(
    kind: CustomerDocumentKind,
    documentId: string,
  ): Observable<DocumentChangedEvent> {
    return this.documentChanges$.pipe(
      filter((event) => event.kind === kind && event.documentId === documentId),
    );
  }

  /** The changes of the documents of one Job. */
  jobChanges(jobId: string): Observable<DocumentChangedEvent> {
    return this.documentChanges$.pipe(filter((event) => event.jobId === jobId));
  }

  private isVisible(): boolean {
    return this.document.visibilityState === 'visible';
  }

  private onVisible(): void {
    this.cancelHiddenStop();
    void this.start();
  }

  private onHidden(): void {
    this.cancelHiddenStop();
    this.hiddenTimer = setTimeout(() => {
      this.hiddenTimer = null;
      void this.stop();
    }, REALTIME_HIDDEN_STOP_MS);
  }

  private cancelHiddenStop(): void {
    if (this.hiddenTimer !== null) {
      clearTimeout(this.hiddenTimer);
      this.hiddenTimer = null;
    }
  }

  /** One try to connect, when the app is visible and the connection is stopped; a failure waits for the next trigger. */
  private async start(): Promise<void> {
    if (this.destroyRef.destroyed || this.unavailable || !this.isVisible()) {
      return;
    }
    if (this.starting) {
      this.startAgain = this.startBroken;
      return;
    }
    this.starting = true;
    this.startBroken = false;
    this.refreshedAfterRejection = false;
    try {
      const connection = await this.build();
      if (connection === null || this.destroyRef.destroyed || !this.isVisible()) {
        return;
      }
      if (connection.state === 'Disconnecting') {
        this.startAfterClose = true;
        return;
      }
      if (connection.state !== 'Disconnected') {
        return;
      }
      await this.startOrRefresh(connection);
      if (this.destroyRef.destroyed) {
        await connection.stop();
        return;
      }
      this.onConnected();
    } catch {
      // No connection: the app polls; the next navigation or return tries again.
      this.isConnected.set(false);
    } finally {
      this.starting = false;
      if (this.startAgain) {
        this.startAgain = false;
        void this.start();
      }
    }
  }

  private onConnected(): void {
    this.rejectedToken = null;
    this.refreshedAfterRejection = false;
    this.isConnected.set(true);
    this.connects.next();
  }

  /** `start()`; after a `401`, one more `start()`, whose `token()` refreshes, unless this trigger has refreshed already. */
  private async startOrRefresh(connection: RealtimeConnection): Promise<void> {
    try {
      await connection.start();
    } catch (error) {
      const rejected = this.sentToken !== null && this.sentToken === this.rejectedToken;
      if (
        !rejected ||
        this.refreshedAfterRejection ||
        this.destroyRef.destroyed ||
        !this.isVisible()
      ) {
        throw error;
      }
      await connection.start();
    }
  }

  /**
   * The token of each start and reconnect: the valid one, else (expired, or the server answered `401` to it) the one
   * after a refresh. Throws, which fails the try, when the session has ended or a refreshed token got a `401` too.
   */
  private async token(): Promise<string> {
    this.sentToken = null;
    const valid = this.auth.getValidAccessToken();
    const rejected = valid !== null && valid === this.rejectedToken;
    if (rejected && this.refreshedAfterRejection) {
      throw new Error('The server does not take the token.');
    }
    if (rejected) {
      this.refreshedAfterRejection = true;
    }
    const token = valid !== null && !rejected ? valid : await tokenAfterRefresh(this.auth);
    if (token === null) {
      // The session has ended and sign-in is open: the start fails, and nothing tries again by itself.
      throw new Error('The session has ended.');
    }
    this.sentToken = token;
    return token;
  }

  /** Stops the connection of a hidden app or a destroyed shell. */
  private async stop(): Promise<void> {
    const connection = await this.connection;
    if (!this.destroyRef.destroyed && this.isVisible()) {
      // The app came back while the library was loading: the start that waits for it goes on.
      return;
    }
    this.startBroken = this.starting;
    this.isConnected.set(false);
    try {
      await connection?.stop();
    } catch {
      // Nothing to show: the connection is gone either way.
    }
    // SignalR calls no `onclose` for a connection that was stopped before it had connected.
    this.startIfAsked();
  }

  /** The stop has ended: the start asked for meanwhile follows. */
  private startIfAsked(): void {
    if (this.startAfterClose) {
      this.startAfterClose = false;
      void this.start();
    }
  }

  /** The connection, built once; null when the library did not load. */
  private build(): Promise<RealtimeConnection | null> {
    this.connection ??= this.create();
    return this.connection;
  }

  private async create(): Promise<RealtimeConnection | null> {
    let connection: RealtimeConnection;
    try {
      connection = await this.factory!(hubUrlOf(this.apiBaseUrl), {
        accessTokenFactory: () => this.token(),
        onUnauthorized: () => (this.rejectedToken = this.sentToken),
      });
    } catch {
      this.unavailable = true;
      return null;
    }

    connection.on(NOTIFICATION_CREATED_EVENT, (payload: unknown) => this.onNotification(payload));
    connection.on(DOCUMENT_CHANGED_EVENT, (payload: unknown) => this.onDocumentChanged(payload));
    connection.onreconnecting(() => this.isConnected.set(false));
    connection.onreconnected(() => this.onConnected());
    connection.onclose(() => {
      this.isConnected.set(false);
      this.startIfAsked();
    });
    return connection;
  }

  private onNotification(payload: unknown): void {
    const event = parseNotificationCreated(payload);
    if (event === null || this.seenIds.includes(event.notificationId)) {
      return;
    }
    this.seenIds.push(event.notificationId);
    if (this.seenIds.length > REALTIME_SEEN_IDS) {
      this.seenIds.shift();
    }
    this.events.next(event);
  }

  private onDocumentChanged(payload: unknown): void {
    const event = parseDocumentChanged(payload);
    if (event === null) {
      return;
    }
    // A link generated again after it expired keeps the version, so its event repeats the earlier one: never dropped.
    if (event.change !== 'LinkGenerated') {
      const key = `${event.kind}:${event.documentId}:${event.change}:${event.version}`;
      if (this.seenChanges.includes(key)) {
        return;
      }
      this.seenChanges.push(key);
      if (this.seenChanges.length > REALTIME_SEEN_IDS) {
        this.seenChanges.shift();
      }
    }
    this.documentEvents.next(event);
  }

  /** Sign out (the shell is destroyed): the connection stops and nothing starts it again. */
  private onDestroy(): void {
    this.cancelHiddenStop();
    this.startAfterClose = false;
    void this.stop();
  }

  /** `url` without its query and fragment: the screen it shows. */
  private pathOf(url: string): string {
    const tree = this.router.parseUrl(url);
    tree.queryParams = {};
    tree.fragment = null;
    return this.router.serializeUrl(tree);
  }
}
