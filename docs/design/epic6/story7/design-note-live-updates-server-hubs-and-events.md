# Design Note: Live updates T1. Server: the Provider and Customer hubs and publishing events
**Task:** [Live updates T1. Server: the Provider and Customer hubs and publishing events](https://github.com/Reenbit/camp-2026-mmartsinko/issues/668) (Story 6.7: "Notifications in the app")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-18

## 1. What this touches
Today the screens learn about a change only by polling: the Provider's bell asks `has-new` every 60 s, and the Customer's `/e/{token}` and `/i/{token}` ask `…/{token}/version` every 60 s. This task adds two SignalR hubs that tell the open page "something changed, read it again". Server only, failing tests first; nothing is visible until T2 (the bell and tab dots) and T4 (the Customer's page) use it.

**An event is a hint, not data:** only ids and the new version. The client then reads through the REST endpoints it already uses, so it shows exactly what a page reload would show. No new business rules, no new tables, no migration.

**Changes:** the `IRealtimePublisher` port (Application) and a call to it after a successful save in the handlers listed in the contract; `ProviderHub`, `CustomerHub`, `RealtimeContract.cs`, the `IHubContext` publisher, hub mapping and options, the token redaction of `access_token=` (Api); a comment in `container-apps.bicep` next to `maxReplicas: 1`. Polling stays as it is: it is the fallback when the hub is not connected.

## 2. Data flow
**Provider hub (`/hubs/provider`)**
1. The client connects with its access token: `Authorization: Bearer` on negotiate and Long Polling, `access_token` in the query for WebSockets (read only for paths under `/hubs/`).
2. The existing JWT check runs, including the revoked-session check of BUG-025. Missing, invalid, expired or revoked token: `401`, no connection.
3. The connection joins the group `provider:{providerId}`, taken from the token.
4. A Customer approves or rejects an Estimate, or pays or rejects an Invoice. The handler saves the answer and its notification as today. Only after the save returns `Saved`, it calls the publisher with the saved notification.
5. The publisher sends `NotificationCreated` (`notificationId`, `type`, `tab`, `documentId`, `jobId`, `occurredAt`) to that Provider's group. A send that throws is logged and swallowed; the HTTP answer does not change.
6. The connection is closed when the access token expires (at most 1 h); the client reconnects with a fresh token.

**Customer hub (`/hubs/customer`)**
1. The page connects anonymously; no token in the URL. Negotiate falls under the same public rate limit as the document routes (60 per minute per IP).
2. More than 20 open connections from one IP: the new one is closed at once. A connection that does not call `Watch` within 10 s is closed.
3. The page calls `Watch(kind, token)` once. The token goes through the same checks as the version endpoint. Valid: the connection joins `doc:{kind}:{documentId}` and gets `{ "watching": true }`. Anything else, or a second call: `{ "watching": false }` with no reason, then the connection is closed. The page goes on with its version poll. After `{ "watching": true }` the page reads `version` once: a change saved while `Watch` read the document, before the connection joined the group, sent its event to nobody.
4. The Provider (Update, Revise, Delete, Paid in cash, Cancel job, Move to Active, Delete job) or the Customer (an answer) saves a change that raises a document's version or deletes it. After `Saved`, the handler publishes `VersionChanged { version }` for each document it changed: the saved version, or `null` after a delete. Generate link keeps the version and sends nothing.
5. The page compares the version with its own and reloads through REST if it differs.

**Both:** a refused action (not found, stale version, rule broken, validation) sends nothing. In a retry loop only the attempt that saved sends. Nothing is replayed after a reconnect: the client runs its normal check (`has-new`, `version`) after it reconnects.

## 3. Alternatives

### A. Where an event is published
#### Option A1: The handler calls `IRealtimePublisher` after `Saved`
- **Pros:** explicit; the handler knows the saved document, version and outcome; refused actions and lost saves never reach the call; easy to test with a fake publisher.
- **Cons:** about 12 handlers get one more call each; a new handler can forget it.

#### Option A2: An EF Core `SaveChanges` interceptor that publishes for every changed document
- **Pros:** one place; a new handler cannot forget.
- **Cons:** runs inside Infrastructure and sees rows, not outcomes; it cannot tell a notification for the Provider from a version change for the Customer without business knowledge; harder to keep "at most once" in the retry loops.

### B. How the Customer says which document to watch
#### Option B1: `Watch(kind, token)` after connecting
- **Pros:** the token never appears in a URL, so it is not in request logs or proxies; one place answers yes or no.
- **Cons:** an extra round trip; the connection exists for a moment before it is checked (hence the 10 s close).

#### Option B2: The token in the hub URL, checked on connect
- **Pros:** one step.
- **Cons:** the token sits in the query string of every request, in every log on the way.

### C. Limits on the Customer hub
#### Option C1: The existing public rate limit on the hub endpoint, plus at most 20 connections per IP counted in memory
- **Pros:** reuses `PublicEstimateRateLimitSettings`, one counter with the document routes; the connection count is a small in-memory counter, fine with one replica.
- **Cons:** a counter in memory does not work across replicas; many Customers behind one IP (mobile carrier NAT) can hit 20 and fall back to polling.

#### Option C2: The rate limit only
- **Pros:** nothing new to write.
- **Cons:** the rate limiter sees HTTP requests only; a held-open WebSocket is not counted, so one IP can keep many connections open.

### D. The event types shared with the client
#### Option D1: Hand-written `RealtimeContract.cs` and `realtime-contract.ts`, with tests pinning each event's JSON
- **Pros:** no new tool; the JSON of each event is fixed by a test on the server side.
- **Cons:** the two files must be changed together by hand.

#### Option D2: A generator for the hub contract
- **Pros:** one source.
- **Cons:** NSwag does not cover SignalR; the available generators are small and not widely maintained.

## 4. Chosen approach and why
1. **A1.** It follows the existing handler shape (`Saved` decides) and gives "after the commit, at most once" for free: the call stands after the save and after the retry loop has left. The public handlers take the Provider and the document from the saved document, not from `ICurrentProvider`, which is empty there. A test per action pins that it sends once with the version the REST read returns, and that refused actions send nothing.
2. **B1.** The document token is a secret; keeping it out of URLs is how the project already treats it (Design Note 4.7-T1, decision 6).
3. **C1, with 20 connections per IP** (agreed with the developer, 18 Dec 2026). The hub takes the same rate limit policy as the other public pages, 60 per minute per IP, set on the hub endpoint, so it covers negotiate and the Long Polling requests. `Watch` runs inside the connection and is not an HTTP request, so it is bounded by the connection limits instead: once per connection, 20 connections per IP, closed without `Watch` in 10 s, messages up to 1 KB. Hitting a limit costs nothing but live updates: the page keeps polling.
4. **D1.** The contract is three small messages; a test that serializes each one is cheaper than a tool.
5. **The Provider hub has no rate limit.** The limiter is attached per endpoint (`[EnableRateLimiting]`), there is no global limiter, so `/hubs/provider` is not caught by accident; a test pins it.
6. **Auth expiry: `CloseOnAuthenticationExpiration`.** The access token lives 1 h, so a connection lives at most 1 h; the client reconnects with a refreshed token and the revoked-session check runs again then. Closing a connection at the moment of revoke is a follow-up.
7. **CORS stays as it is.** The client connects with `withCredentials: false`, so the current policy (no `AllowCredentials`) works for negotiate and Long Polling.
8. **Logs: as the project already does.** `RedactingLoggerProvider` gets one more rule that hides the value of `access_token=` in the query, next to the document-link token. The document token sent in `Watch` is never logged by our code; SignalR writes invocation arguments only at Debug, and `Microsoft.AspNetCore` stays at `Warning` on every environment. `EnableDetailedErrors` stays off. A test captures the logs of a full connect, `Watch` and event and finds no token.
9. **One replica, no backplane.** `maxReplicas: 1` stays; the Bicep gets a comment that more replicas need Azure SignalR Service or a Redis backplane, and the per-IP connection counter must move with it.
10. **Container Apps ingress.** `transport: 'auto'` already passes WebSockets. The ingress closes an idle connection after about 4 minutes; SignalR's 15 s keep-alive stays well under it. A deploy drops every connection; the client reconnects on its own and runs its normal check. An open socket keeps the replica from scaling to zero, so T2 and T4 connect only while the app is visible (agreed with the developer).

## 5. Risks and impact
1. **A missed publish call.** About 12 handlers change; a new one later can forget the call. Each action has a test that expects exactly one event, so a forgotten call fails a test.
2. **An event can be lost.** There is no outbox: a crash between the commit and the send, or a dropped connection, loses the hint. Accepted: the client checks on reconnect, and the 60 s poll still runs as the fallback. A rare duplicate is harmless, the client compares the version.
3. **A failing hub must not break a save.** The publisher catches and logs everything; a test with a throwing publisher checks the HTTP answer is unchanged.
4. **Isolation.** A Provider must never get another Provider's events: the group comes from the token, the public handlers take the Provider from the saved document. Tested with two Providers.
5. **Tokens in logs.** The access token in the query and the document token in `Watch` must not reach any log. Covered by decision 8 and its test.
6. **Abuse of the anonymous hub.** Covered by the limits of decision 3; the connection counter is in memory and must change if replicas are added (decision 9).
7. **Flaky tests.** SignalR tests wait for messages over WebSockets and Long Polling in the test server; each wait gets a short timeout and "nothing was sent" is checked after the action has returned, not by sleeping.
8. **Costs on staging.** An open connection keeps the API replica up; with connect-only-while-visible the effect is small and is measured on staging.
9. **Existing behaviour.** The REST endpoints, the poll, notifications and emails are unchanged; the hubs only add messages.

## 6. Technologies
- .NET 10, ASP.NET Core Web API, ASP.NET Core SignalR (part of the shared framework, no new server package).
- `Microsoft.AspNetCore.SignalR.Client` 10.0.x, in the API test project only.
- xUnit with Testcontainers, as in the existing API tests.
- Azure Container Apps (Bicep comment only).

## 7. Questions for the BA/QA intern
None. Settled with the developer on 18 Dec 2026: the client connects only while the app is visible; 20 connections per IP and the public rate limit of 60 per minute; checking a real payment on staging is not part of this task; no outbox; tokens are kept out of the logs the way the project already does it.

## 8. Estimate
4 Hours.

- Failing tests: both hubs, auth, `Watch`, limits, one event per action, nothing on refused actions, a throwing publisher, no tokens in logs: 1.5 h;
- the two hubs, the publisher, the contract, the limits and the log redaction: 1 h;
- the publish call in the handlers: 1 h;
- the Bicep comment, the check on staging: 0.5 h.
