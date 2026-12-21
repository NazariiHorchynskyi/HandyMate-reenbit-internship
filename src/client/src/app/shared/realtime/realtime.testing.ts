/*
 * For the specs of live updates (Design Note live updates T2): a stand-in for the SignalR connection that the specs drive
 * (an event, a drop, a reconnect, a close), and the provider that puts it behind `REALTIME_CONNECTION`.
 */

import { Provider, signal } from '@angular/core';
import { Subject, filter } from 'rxjs';
import {
  REALTIME_CONNECTION,
  RealtimeConnection,
  RealtimeConnectionFactory,
  RealtimeConnectionOptions,
  RealtimeConnectionState,
} from './realtime-connection';
import {
  CustomerDocumentKind,
  DOCUMENT_CHANGED_EVENT,
  DocumentChangedEvent,
  NOTIFICATION_CREATED_EVENT,
  NotificationCreatedEvent,
} from './realtime-contract';
import { RealtimeService } from './realtime.service';

/** In `startErrors`: the server answers the negotiate with a `401`. */
export const UNAUTHORIZED = Symbol('401');

/** What SignalR rejects with after a `401` on negotiate: no status, only its text (`realtime-unauthorized.spec.ts`). */
function negotiateError(): Error {
  return Object.assign(
    new Error(
      "Failed to complete negotiation with the server: Error: Unauthorized: Status code '401'",
    ),
    { errorType: 'FailedToNegotiateWithServerError' },
  );
}

/** A hub connection the spec drives. `start()` answers at once unless `startErrors` or `holdStarts` says otherwise. */
export class FakeRealtimeConnection implements RealtimeConnection {
  state: RealtimeConnectionState = 'Disconnected';
  readonly startCalls: number[] = [];
  stopCalls = 0;
  /** What the next starts reject with, in turn (no network, or `UNAUTHORIZED`). */
  readonly startErrors: unknown[] = [];
  /** `start()` waits for `finishStart()`. */
  holdStarts = false;
  /** The tokens the factory gave, one per `start()`; none on an anonymous hub. */
  readonly tokens: (string | Error)[] = [];
  /** The hub methods called, in turn (the Customer hub's `Watch`). */
  readonly invokeCalls: { method: string; args: unknown[] }[] = [];
  /**
   * What the next calls answer, in turn; an `Error` rejects, a function runs at the call (to drop the connection during
   * it) and its result is the answer. With none left: `{ watching: true }`.
   */
  readonly invokeAnswers: unknown[] = [];

  private readonly handlers = new Map<string, ((...args: unknown[]) => void)[]>();
  private readonly closed: ((error?: Error) => void)[] = [];
  private readonly reconnecting: ((error?: Error) => void)[] = [];
  private readonly reconnectedCallbacks: ((connectionId?: string) => void)[] = [];
  private pendingStart: { resolve: () => void; reject: (error: Error) => void } | null = null;

  constructor(
    readonly url: string,
    readonly options: RealtimeConnectionOptions,
  ) {}

  async start(): Promise<void> {
    if (this.state !== 'Disconnected') {
      throw new Error(`Cannot start a connection that is ${this.state}.`);
    }
    this.startCalls.push(Date.now());
    this.state = 'Connecting';
    const stopsBefore = this.stopCalls;
    try {
      await this.negotiate();
      if (this.stopCalls !== stopsBefore) {
        throw new Error('The connection was stopped during negotiation.');
      }
    } catch (error) {
      this.state = 'Disconnected';
      throw error;
    }
    if (this.holdStarts) {
      await new Promise<void>((resolve, reject) => (this.pendingStart = { resolve, reject }));
    }
    this.state = 'Connected';
  }

  /** Asks for the token, then fails with the next of `startErrors`, if any. */
  private async negotiate(): Promise<void> {
    try {
      if (this.options.accessTokenFactory) {
        this.tokens.push(await this.options.accessTokenFactory());
      }
    } catch (error) {
      this.tokens.push(error as Error);
      throw error;
    }
    if (this.startErrors.length > 0) {
      const error = this.startErrors.shift();
      if (error === UNAUTHORIZED) {
        this.options.onUnauthorized?.();
        throw negotiateError();
      }
      throw error;
    }
  }

  /** One try of the automatic reconnect after a `drop()`: it takes a token and `startErrors` as a start does. */
  async tryReconnect(): Promise<void> {
    try {
      await this.negotiate();
    } catch {
      return;
    }
    this.reconnect();
  }

  /** Lets a held `start()` finish. */
  finishStart(): void {
    this.pendingStart?.resolve();
    this.pendingStart = null;
  }

  async stop(): Promise<void> {
    this.stopCalls++;
    // As SignalR: a stop during a start makes the start fail.
    this.pendingStart?.reject(new Error('The connection was stopped during negotiation.'));
    this.pendingStart = null;
    if (this.state === 'Disconnected') {
      return;
    }
    this.state = 'Disconnected';
    this.closed.forEach((callback) => callback());
  }

  on(event: string, handler: (...args: unknown[]) => void): void {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
  }

  async invoke(method: string, ...args: unknown[]): Promise<unknown> {
    if (this.state !== 'Connected') {
      throw new Error(`Cannot invoke on a connection that is ${this.state}.`);
    }
    this.invokeCalls.push({ method, args });
    const next = this.invokeAnswers.length > 0 ? this.invokeAnswers.shift() : { watching: true };
    const answer = typeof next === 'function' ? (next as () => unknown)() : next;
    await Promise.resolve();
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  }

  onclose(callback: (error?: Error) => void): void {
    this.closed.push(callback);
  }

  onreconnecting(callback: (error?: Error) => void): void {
    this.reconnecting.push(callback);
  }

  onreconnected(callback: (connectionId?: string) => void): void {
    this.reconnectedCallbacks.push(callback);
  }

  /** The server sends `event` (`NotificationCreated` unless given) with `payload`. */
  emit(payload: unknown, event = NOTIFICATION_CREATED_EVENT): void {
    (this.handlers.get(event) ?? []).forEach((handler) => handler(payload));
  }

  /** The connection dropped: the automatic reconnect delays start. */
  drop(): void {
    this.state = 'Reconnecting';
    this.reconnecting.forEach((callback) => callback(new Error('Connection lost.')));
  }

  /** An automatic reconnect worked. */
  reconnect(): void {
    this.state = 'Connected';
    this.reconnectedCallbacks.forEach((callback) => callback('next'));
  }

  /** The automatic reconnect delays gave up: the connection is closed. */
  giveUp(): void {
    this.state = 'Disconnected';
    this.closed.forEach((callback) => callback(new Error('Gave up.')));
  }
}

/** The connections a spec's factory built, the latest last; `factory` is what `REALTIME_CONNECTION` gives. */
export class FakeRealtime {
  readonly connections: FakeRealtimeConnection[] = [];
  /** The library does not load: the factory rejects. */
  failLoad = false;
  /** What the starts of the next connection built reject with, in turn (see `FakeRealtimeConnection.startErrors`). */
  readonly startErrors: unknown[] = [];
  /** The starts of the connections built wait for `finishStart()`. */
  holdStarts = false;
  /** What the hub calls of the next connection built answer, in turn (see `FakeRealtimeConnection.invokeAnswers`). */
  readonly invokeAnswers: unknown[] = [];
  readonly factory: RealtimeConnectionFactory = async (url, options) => {
    if (this.failLoad) {
      throw new Error('Failed to fetch dynamically imported module.');
    }
    const connection = new FakeRealtimeConnection(url, options);
    connection.startErrors.push(...this.startErrors.splice(0));
    connection.holdStarts = this.holdStarts;
    connection.invokeAnswers.push(...this.invokeAnswers.splice(0));
    this.connections.push(connection);
    return connection;
  };

  /** The one connection built so far. */
  get connection(): FakeRealtimeConnection {
    const connection = this.connections.at(-1);
    if (!connection) {
      throw new Error('No connection was built.');
    }
    return connection;
  }
}

/**
 * A stand-in of the shell's `RealtimeService` for the specs of its listeners (the bell, Estimates & Invoices,
 * Notifications, and with live updates T3 the document screens, the lists, the Job screen and the forms): the spec sends
 * events and connects through its subjects, and sets `connected`. `documentChanges` and `jobChanges` filter
 * `documentChanges$` as the service does.
 */
export function realtimeStub(connected = true) {
  const documentChanges$ = new Subject<DocumentChangedEvent>();
  return {
    notifications$: new Subject<NotificationCreatedEvent>(),
    documentChanges$,
    documentChanges: (kind: CustomerDocumentKind, documentId: string) =>
      documentChanges$.pipe(
        filter((event) => event.kind === kind && event.documentId === documentId),
      ),
    jobChanges: (jobId: string) => documentChanges$.pipe(filter((event) => event.jobId === jobId)),
    catchUp$: new Subject<void>(),
    connected: signal(connected),
  } satisfies Pick<
    RealtimeService,
    | 'notifications$'
    | 'documentChanges$'
    | 'documentChanges'
    | 'jobChanges'
    | 'catchUp$'
    | 'connected'
  >;
}

export type RealtimeStub = ReturnType<typeof realtimeStub>;

export function provideFakeRealtime(fake: FakeRealtime): Provider {
  return { provide: REALTIME_CONNECTION, useValue: fake.factory };
}

/** A `NotificationCreated` payload as the server sends it (T1's `RealtimeContractTests`). */
export function notificationCreated(
  more: Partial<NotificationCreatedEvent> = {},
): NotificationCreatedEvent {
  return {
    notificationId: '01938a3c-0000-7000-8000-000000000001',
    type: 'InvoicePaid',
    tab: 'invoices',
    documentId: '01938a3c-0000-7000-8000-000000000002',
    jobId: '01938a3c-0000-7000-8000-000000000003',
    occurredAt: '2026-12-06T07:30:00+00:00',
    ...more,
  };
}

/** A `DocumentChanged` payload as the server sends it (T3's `RealtimeContractTests`): an Estimate edited to version 1. */
export function documentChanged(more: Partial<DocumentChangedEvent> = {}): DocumentChangedEvent {
  return {
    kind: 'estimate',
    documentId: '01938a3c-0000-7000-8000-000000000002',
    jobId: '01938a3c-0000-7000-8000-000000000003',
    change: 'Edited',
    version: 1,
    ...more,
  };
}

/** The server sends `DocumentChanged` with `payload` on `connection`. */
export function emitDocumentChanged(connection: FakeRealtimeConnection, payload: unknown): void {
  connection.emit(payload, DOCUMENT_CHANGED_EVENT);
}
