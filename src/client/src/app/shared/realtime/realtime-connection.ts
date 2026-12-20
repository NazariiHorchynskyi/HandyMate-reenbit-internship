import { InjectionToken } from '@angular/core';
import type { HttpRequest, HttpResponse } from '@microsoft/signalr';

/** SignalR's `HubConnectionState` values, as strings (the enum's values), so this file needs no import of the library. */
export type RealtimeConnectionState =
  'Disconnected' | 'Connecting' | 'Connected' | 'Disconnecting' | 'Reconnecting';

/** What the app uses of a hub connection: the part of SignalR's `HubConnection` the service needs, so tests replace it. */
export interface RealtimeConnection {
  start(): Promise<void>;
  stop(): Promise<void>;
  on(event: string, handler: (...args: unknown[]) => void): void;
  /** Calls a hub method and gives its answer (the Customer hub's `Watch`, live updates T4). */
  invoke(method: string, ...args: unknown[]): Promise<unknown>;
  /** The connection ended: after `stop()`, or after the automatic reconnect delays gave up. */
  onclose(callback: (error?: Error) => void): void;
  /** The connection dropped and the automatic reconnect delays started. */
  onreconnecting(callback: (error?: Error) => void): void;
  /** An automatic reconnect worked. */
  onreconnected(callback: (connectionId?: string) => void): void;
  /** SignalR's `HubConnectionState`. */
  readonly state: RealtimeConnectionState;
}

/** What a connection is given; an anonymous hub (the Customer's, live updates T4) gets neither. */
export interface RealtimeConnectionOptions {
  /** The access token for each connect and reconnect; a rejected promise fails the start. */
  readonly accessTokenFactory?: () => Promise<string>;
  /**
   * The server answered a `401` to a request of the connection, on a start, an automatic reconnect or a long poll: it
   * does not take the last token. Called before the start or the reconnect try fails, as SignalR's own error of a
   * failed negotiate carries no status.
   */
  readonly onUnauthorized?: () => void;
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

/**
 * A SignalR connection (Design Note live updates T2, section 2, step 1): the library in its own lazy chunk (the only file
 * that imports it; ESLint rejects a static import), WebSockets first and Long Polling as the fallback, no cookies, JSON,
 * the automatic reconnect delays. Its requests go through SignalR's own HTTP client, wrapped to report a `401`.
 * No SignalR log: a WebSocket URL carries the token, and SignalR must not print it. The browser itself still prints
 * the full URL when a WebSocket fails (Design Note live updates T2, section 5, risk 4).
 */
export async function createSignalRConnection(
  url: string,
  options: RealtimeConnectionOptions,
): Promise<RealtimeConnection> {
  const signalR = await import('@microsoft/signalr');
  const http = new signalR.DefaultHttpClient(signalR.NullLogger.instance);
  class UnauthorizedAwareHttpClient extends signalR.HttpClient {
    override async send(request: HttpRequest): Promise<HttpResponse> {
      const response = await http.send(request);
      if (response.statusCode === 401) {
        options.onUnauthorized?.();
      }
      return response;
    }
    override getCookieString(requestUrl: string): string {
      return http.getCookieString(requestUrl);
    }
  }
  const connection = new signalR.HubConnectionBuilder()
    .withUrl(url, {
      transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling,
      withCredentials: false,
      accessTokenFactory: options.accessTokenFactory,
      httpClient: new UnauthorizedAwareHttpClient(),
    })
    .withAutomaticReconnect([...RECONNECT_DELAYS_MS])
    .withHubProtocol(new signalR.JsonHubProtocol())
    .configureLogging(signalR.LogLevel.None)
    .build();
  return {
    start: () => connection.start(),
    stop: () => connection.stop(),
    on: (event, handler) => connection.on(event, handler),
    // Stub (live updates T4 tests first): the hub method is not called yet.
    invoke: () => Promise.reject(new Error('Not built yet: live updates T4.')),
    onclose: (callback) => connection.onclose(callback),
    onreconnecting: (callback) => connection.onreconnecting(callback),
    onreconnected: (callback) => connection.onreconnected(callback),
    // The enum's values are these strings.
    get state() {
      return connection.state as RealtimeConnectionState;
    },
  };
}
