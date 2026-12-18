import { InjectionToken } from '@angular/core';

/** SignalR's `HubConnectionState` values, as strings (the enum's values), so this file needs no import of the library. */
export type RealtimeConnectionState =
  'Disconnected' | 'Connecting' | 'Connected' | 'Disconnecting' | 'Reconnecting';

/** What the app uses of a hub connection: the part of SignalR's `HubConnection` the service needs, so tests replace it. */
export interface RealtimeConnection {
  start(): Promise<void>;
  stop(): Promise<void>;
  on(event: string, handler: (...args: unknown[]) => void): void;
  /** The connection ended: after `stop()`, or after the automatic reconnect delays gave up. */
  onclose(callback: (error?: Error) => void): void;
  /** The connection dropped and the automatic reconnect delays started. */
  onreconnecting(callback: (error?: Error) => void): void;
  /** An automatic reconnect worked. */
  onreconnected(callback: (connectionId?: string) => void): void;
  /** SignalR's `HubConnectionState`. */
  readonly state: RealtimeConnectionState;
}

export interface RealtimeConnectionOptions {
  /** The access token for each connect and reconnect; a rejected promise fails the start. */
  readonly accessTokenFactory: () => Promise<string>;
  /**
   * The server answered a `401` to a request of the connection, on a start, an automatic reconnect or a long poll: it
   * does not take the last token. Called before the start or the reconnect try fails, as SignalR's own error of a
   * failed negotiate carries no status.
   */
  readonly onUnauthorized: () => void;
}

/** Builds a connection to the hub at `url`. Async: the library is loaded with a dynamic `import()` on the first call. */
export type RealtimeConnectionFactory = (
  url: string,
  options: RealtimeConnectionOptions,
) => Promise<RealtimeConnection>;

/** The delays of the automatic reconnect after a drop; after the last, the next navigation or return starts again. */
export const RECONNECT_DELAYS_MS: readonly number[] = [0, 2_000, 10_000, 30_000];

/**
 * The hub connection factory, or null where live updates are off (the specs' default, `src/test-providers.ts`): the app
 * then polls as before. The pattern of `WEB_LOCKS`: tests replace it with `realtime.testing.ts`.
 */
export const REALTIME_CONNECTION = new InjectionToken<RealtimeConnectionFactory | null>(
  'REALTIME_CONNECTION',
  { providedIn: 'root', factory: () => createSignalRConnection },
);

/** Stub (live updates T2 tests first): a SignalR connection to the hub at `url`. */
export async function createSignalRConnection(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _url: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _options: RealtimeConnectionOptions,
): Promise<RealtimeConnection> {
  throw new Error('Not implemented');
}
