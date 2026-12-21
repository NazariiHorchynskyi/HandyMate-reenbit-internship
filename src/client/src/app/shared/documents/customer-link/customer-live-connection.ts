import { RealtimeConnection, RealtimeConnectionFactory } from '../../realtime/realtime-connection';
import {
  CUSTOMER_HUB_PATH,
  CustomerDocumentKind,
  VERSION_CHANGED_EVENT,
  WATCH_METHOD,
  parseVersionChanged,
  parseWatchResult,
} from '../../realtime/realtime-contract';

/** What the connection tells the watch that owns it. */
export interface CustomerLiveEvents {
  /** The hub watches the document now (true: `Watch` said so), or no longer (false: a drop, a stop, a close). */
  readonly watching: (watching: boolean) => void;
  /** `Watch` answered: true (the hub joined the document's group) or false (refused, no more connections). */
  readonly watched: (watching: boolean) => void;
  /** `VersionChanged` came while watching: the new version, or null after a delete. */
  readonly changed: (version: number | null) => void;
}

/**
 * The hub URL: `?ngsw-bypass=true` tells the Angular service worker of a phone that has the Provider's app installed to
 * leave negotiate and Long Polling alone (as T2); the server ignores it. Nothing in it names the document.
 */
export function customerHubUrlOf(apiBaseUrl: string): string {
  return `${apiBaseUrl}${CUSTOMER_HUB_PATH}?ngsw-bypass=true`;
}

/**
 * The Customer's page connection to T1's Customer hub (Design Note live updates T4), owned by `CustomerVersionWatch`,
 * which says when it is wanted (`want`) and when to try again after a failure (`nudge`).
 *
 * - **Anonymous:** no token factory; the link's token goes only in `Watch`, inside the connection, never in the URL.
 * - **`Watch` once per connection,** right after each start and each automatic reconnect (a new connection, out of the
 *   document's group). `true`: watching. `false`, an answer that is not the contract, or a failed call on a connection
 *   that is still up: refused, the connection stops and never starts again for this page.
 * - **Failures wait for a nudge:** a start that fails, or a connection that closes by itself (the reconnect delays gave
 *   up), starts again only on `nudge()` (the return to the tab, a tap after idle), not in a loop.
 * - **No library, no error:** a factory that fails leaves the page polling, and no more tries.
 */
export class CustomerLiveConnection {
  private connection: Promise<RealtimeConnection | null> | null = null;
  /** The connection, once built: a stop during its start must not wait for the start. */
  private built: RealtimeConnection | null = null;
  private wanted = false;
  /** `Watch` answered false: no connection again for this page. */
  private refused = false;
  /** A start failed or the connection closed by itself: no new start until `nudge()`. */
  private failed = false;
  private destroyed = false;
  /** The hub said `watching: true` on the connection that is up now. */
  private watching = false;
  /** A stop of ours is on its way: its close is no failure. */
  private stopping = false;
  /** `run` is on its way; `again` makes it look once more. */
  private running = false;
  private again = false;

  constructor(
    private readonly factory: RealtimeConnectionFactory,
    private readonly url: string,
    private readonly kind: CustomerDocumentKind,
    private readonly token: () => string,
    private readonly events: CustomerLiveEvents,
  ) {}

  /** The watch's rules allow a connection now (a document shows, visible or hidden under 30 s, not idle), or not. */
  want(wanted: boolean): void {
    this.wanted = wanted;
    this.update();
  }

  /** The return to the tab or a tap after idle: a failed start or a closed connection may try again. */
  nudge(): void {
    this.failed = false;
    this.update();
  }

  /** The page goes: the connection stops and nothing starts it again. */
  destroy(): void {
    this.destroyed = true;
    this.update();
  }

  private shouldConnect(): boolean {
    return this.wanted && !this.refused && !this.failed && !this.destroyed;
  }

  private update(): void {
    // A start on its way would hold `run` until it ends: a stop now makes it fail at once.
    if (!this.shouldConnect() && this.built?.state === 'Connecting') {
      void this.stop(this.built);
    }
    void this.run();
  }

  /** Brings the connection to what is wanted, one step at a time; a change meanwhile makes it look again. */
  private async run(): Promise<void> {
    if (this.running) {
      this.again = true;
      return;
    }
    this.running = true;
    try {
      do {
        this.again = false;
        // The library loads only when a connection is first wanted (decision 3: after the document shows).
        if (this.connection === null && !this.shouldConnect()) {
          return;
        }
        const connection = await this.build();
        if (connection === null) {
          return;
        }
        const state = connection.state;
        if (this.shouldConnect() && state === 'Disconnected') {
          await this.start(connection);
        } else if (!this.shouldConnect() && (state === 'Connected' || state === 'Reconnecting')) {
          await this.stop(connection);
        }
      } while (this.again);
    } finally {
      this.running = false;
    }
  }

  private async start(connection: RealtimeConnection): Promise<void> {
    try {
      await connection.start();
    } catch {
      // A stop of ours during the start is no failure; anything else waits for the next nudge. The page polls.
      this.failed = this.shouldConnect();
      return;
    }
    if (!this.shouldConnect()) {
      this.again = true;
      return;
    }
    // Not awaited: `run` is free at once, so a stop while `Watch` waits for its answer (the page goes, idle, a card)
    // stops the connection now, not when the answer comes.
    void this.watch(connection);
  }

  /** `Watch` on the connection that has just started or reconnected. */
  private async watch(connection: RealtimeConnection): Promise<void> {
    let answer: unknown = null;
    try {
      answer = await connection.invoke(WATCH_METHOD, this.kind, this.token());
    } catch {
      // The connection dropped or stopped during the call: its reconnect or the next start calls `Watch` again.
      if (connection.state !== 'Connected') {
        return;
      }
    }
    if (this.destroyed) {
      return;
    }
    if (parseWatchResult(answer)) {
      if (!this.shouldConnect()) {
        // Not wanted any more (a card, idle, the hidden stop): `run` stops it; nothing is reported.
        this.again = true;
        void this.run();
        return;
      }
      if (connection.state !== 'Connected') {
        // It dropped meanwhile: its reconnect calls `Watch` again.
        return;
      }
      this.watching = true;
      this.events.watching(true);
      this.events.watched(true);
      return;
    }
    this.refused = true;
    this.events.watched(false);
    this.again = true;
    void this.run();
  }

  private async stop(connection: RealtimeConnection): Promise<void> {
    this.watching = false;
    this.events.watching(false);
    this.stopping = true;
    try {
      await connection.stop();
    } catch {
      // Nothing to show: the connection is gone either way.
    } finally {
      this.stopping = false;
    }
  }

  /** The connection, built once on the first start (the library loads then); null when it did not load. */
  private build(): Promise<RealtimeConnection | null> {
    this.connection ??= this.create();
    return this.connection;
  }

  private async create(): Promise<RealtimeConnection | null> {
    let connection: RealtimeConnection;
    try {
      connection = await this.factory(this.url, {});
    } catch {
      return null;
    }
    connection.on(VERSION_CHANGED_EVENT, (payload: unknown) => {
      const event = parseVersionChanged(payload);
      if (this.watching && event !== null) {
        this.events.changed(event.version);
      }
    });
    connection.onreconnecting(() => {
      this.watching = false;
      this.events.watching(false);
    });
    connection.onreconnected(() => {
      if (this.shouldConnect()) {
        void this.watch(connection);
      }
    });
    connection.onclose(() => {
      this.watching = false;
      this.events.watching(false);
      if (!this.stopping && this.shouldConnect()) {
        // The reconnect delays gave up, or the server closed it: the next nudge tries again.
        this.failed = true;
      }
      this.update();
    });
    this.built = connection;
    return connection;
  }
}
