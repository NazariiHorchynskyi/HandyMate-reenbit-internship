# Design Note: Live updates T4. Client: the Customer's page live
**Task:** [Live updates T4. Client: the Customer's page live](https://github.com/Reenbit/camp-2026-mmartsinko/issues/671) (Story 6.7: "Notifications in the app")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-18

## 1. What this touches
Today the Customer's pages of a link, the Estimate at `/e/{token}` and the Invoice at `/i/{token}`, learn about a change by asking: `CustomerVersionWatch` reads `GET …/{token}/version` every 60 s while a document shows and the tab is visible, at once on return to the tab, and stops while the "just updated" banner is up or after 60 minutes with no tap, key or wheel. This task connects the page to the Customer hub of T1 (`/hubs/customer`) so that an Edit, Revise, Delete, Cancel job or Paid in cash by the Provider shows within seconds. Client only, failing tests first.

**An event is a hint, not data.** `VersionChanged { version }` only makes the page run the version check it already has, so the banner, the "This link has expired." and "This estimate was canceled." cards and the Refresh flow stay as they are. No new texts, no visual change. Without the hub the page works as today.

**Changes:** `CustomerVersionWatch` (the connection follows its rules; a slower timer while connected) and a new `customer-live-connection.ts` beside it in `shared/documents/customer-link/`; one line in each page's `watch.start(…)` (the document's kind and token); `shared/realtime/realtime-contract.ts` (the Customer hub's path, `Watch`, `VersionChanged` and their parsers) and `realtime-connection.ts` of T2 (`invoke`, and no token for an anonymous hub). No change in nginx, the service worker config or `package.json`: T2 brings them.

**Needs T2 (#669) in `feature/live-updates`.** T2 brings `@microsoft/signalr`, the connection factory with the lazy `import()` and the reconnect delays, `realtime-contract.ts`, the test stand-in and `wss://` in the CSP. On 18 Dec 2026 T2 is built on its two branches but not merged.

## 2. Data flow
1. The page reads the document by its token, as today. When the document shows (not on an end card, not while loading) and the tab is visible, the watch loads `@microsoft/signalr` with T2's dynamic `import()` and connects to `{apiBaseUrl}/hubs/customer?ngsw-bypass=true`: anonymous, WebSockets first and Long Polling as the fallback, JSON, `withCredentials: false`, nothing in the URL that names the document.
2. Right after the connection starts, the watch calls `Watch(kind, token)` once (`kind` is `estimate` or `invoice`). The hub closes a connection with no `Watch` within 10 s.
3. `{ watching: true }`: the watch runs one version check, since a change saved while the hub joined the group was sent to nobody. `{ watching: false }` (or `Watch` fails): one version check, the connection is stopped, and the page polls every 60 s until it is closed; no new connection.
4. The Provider saves a change. T1 sends `VersionChanged { version }` to the document's group: the new version, or `null` after a delete.
5. The watch compares: `null`, or a version above the one shown and above the last one it reacted to, runs one version check (one at a time, as today); an equal or lower version, a repeat, or a payload that is not the contract does nothing.
6. The check does what it does today: a higher version shows the banner, `404` the "expired" card, `410` the "canceled" card. On a card no document shows, so the connection stops.
7. While connected, the timer checks every 10 minutes, for a link that expires by time (no event for that); while not connected, every 60 s, as today. While the banner is up the timer stops, as today; the connection stays, so a delete or a cancel still ends the page.
8. Hidden, idle or a card: the connection closes (section 4, decision 6). Visible again, or a tap after idle: the check at once, as today, and a new connection with a new `Watch`. After a drop, SignalR reconnects with T2's delays `[0, 2 s, 10 s, 30 s]`; each reconnect is a new connection, so it calls `Watch` once more and runs one check. After the last delay, the next return to the tab or the next tap after idle connects again.

## 3. Alternatives
### A. Where the connection lives
#### Option A1: inside `CustomerVersionWatch`, its code in its own file
- **Pros:** the watch already owns "a document shows, the tab is visible, not idle", the check and its one-at-a-time rule; the connection follows the same rules with no second copy; the pages change by one line; the connection ends with the page that provides the watch.
- **Cons:** the watch grows; on the Payment page (`/i/{token}/pay`), which has no watch, there is no connection either.
#### Option A2: a second service provided by each page next to the watch
- **Pros:** the watch stays as it is.
- **Cons:** the visible, idle and "document shows" rules exist twice; each page wires two services and the check twice.
#### Option A3: in the Invoice layout and the Estimate page
- **Pros:** the Payment page is connected too.
- **Cons:** the rules again exist twice; the Payment page has no version check today to run on an event (its return to the Invoice page checks at once).

### B. What T4 takes from T2 and what it does itself
#### Option B1: T2 first; T4 reuses its connection factory and adds a little to it
- **Pros:** one lazy chunk, one copy of the transport, logging and reconnect settings; T2's lint rule already keeps SignalR out of the eager bundle; T2's stand-in (`realtime.testing.ts`) serves T4's tests; the package, CSP and service worker work is done once.
- **Cons:** T4 waits for T2's merge; a small change in T2's files: `accessTokenFactory` and `onUnauthorized` become optional (no token and no `401` on an anonymous hub) and `RealtimeConnection` gets `invoke`.
#### Option B2: T4 writes its own Customer hub factory
- **Pros:** no wait, no change in T2's files.
- **Cons:** a second copy of the builder (transport, logging, delays) to keep equal; the package, `realtime-contract.ts` and the CSP would be added twice and conflict when both merge.
#### Option B3: extract a shared builder now, before T2 merges
- **Pros:** a clean shared part from the start.
- **Cons:** T2 is already built and in review; it would be redone for a change of two optional fields.

**What stays separate in either case:** the visible, hidden and idle rules. T2's `RealtimeService` is the Provider's (the token, the router, the shell, 30 s after hidden, no idle); the Customer's rules are the watch's. Sharing them would tie two different lifecycles together for a few lines.

### C. When the library loads (point 1)
#### Option C1: when the page starts, together with the document read
- **Pros:** connected a little sooner.
- **Cons:** about 16 kB more on the first load of every link, even one that ends on a card; competes with the document read on a slow phone network.
#### Option C2: after the document shows
- **Pros:** the document is never slower than today; a link that ends on a card loads nothing more.
- **Cons:** the first second or so after the document shows has no connection; the check of step 3 covers it.

### D. Hidden and idle (point 6)
#### Option D1: close at once when hidden, as the watch's timer stops
- **Pros:** the exact rule of `CustomerVersionWatch`, as the card says.
- **Cons:** a short switch to another app (to reply to a text) costs a reconnect and a negotiate, which counts in the public limit of 60 requests a minute per IP.
#### Option D2: close 30 s after hidden, as T2
- **Pros:** the same rule as the Provider's app; a short switch costs nothing; the replica can still scale to zero.
- **Cons:** differs from the watch's timer rule; events while hidden do nothing (the check runs only when visible), so it buys only the saved reconnect.

In both: idle (60 minutes with no tap, key, wheel or return) closes the connection, and the next of them opens it.

### E. The timer while connected (point 4)
#### Option E1: no timer while connected
- **Pros:** fewest requests.
- **Cons:** a link that expires by time sends no event; the page would show an expired document until the next return or tap.
#### Option E2: every 10 minutes while connected, 60 s while not
- **Pros:** what the card asks; an expired link shows its card within 10 minutes; one request in ten instead of every one.
- **Cons:** the idle count can no longer count timer beats; it counts time since the last activity.

## 4. Chosen approach and why
1. **A1, the watch owns the connection** (agreed with the developer, 18 Dec 2026). **Reason:** one place for the rules the card says must be the same; the pages pass `{ kind, token }` and nothing else changes in them. The Payment page stays without one, as it stays without a check.
2. **B1, T2 first, as it is** (agreed with the developer, 18 Dec 2026). **Reason:** T2 is built; T4 needs two optional fields and `invoke` in its factory, not a second copy. In T4's build `accessTokenFactory` and `onUnauthorized` become optional and `RealtimeConnection` gets `invoke`; the visible, hidden and idle rules are not shared. T4's contract part (`CUSTOMER_HUB_PATH`, `WATCH_METHOD`, `VERSION_CHANGED_EVENT`, `parseWatchResult`, `parseVersionChanged`) goes into T2's `realtime-contract.ts`. T4's failing tests start once T2 is merged into `feature/live-updates`.
3. **C2, after the document shows.** **Reason:** the document is what the Customer came for. **Budget:** today the first load of a link is the initial bundle, 432 kB (96 kB transferred), plus the page's chunk (Estimate 16 kB, 4.6 kB transferred). SignalR 11.0.0 is about 63 kB (16 kB transferred, T2's measurement) in its own chunk, loaded once after the document shows; the initial bundle (budget: 500 kB warning, 1 MB error) does not grow. The build's chunk list is checked again in this task.
4. **`Watch` once per connection, after the document shows (point 2), and again after each reconnect** (agreed with the developer, 18 Dec 2026). **Reason:** the contract allows one call per connection, and an automatic reconnect is a new connection that has left the document's group; T1 closes a connection with no `Watch` within 10 s. So the issue's "never twice" means never twice on one connection: each reconnect calls `Watch` once and runs one check. `false` stops live updates for this page: the check runs once and the 60 s timer goes on.
5. **Higher or `null` → one check; equal or lower → nothing (point 3).** **Reason:** the contract says duplicates are rare and to compare `version`; the watch also remembers the last version it reacted to, so a repeat does not check twice. The rule holds while the banner is up: a Cancel job raises the version and only the check finds its `410`.
6. **D2 for hidden, idle as the watch (point 6), the delays from T2.** A deliberate change to point 6 of the issue, which asks for the same visible rule as `CustomerVersionWatch` (close at once), agreed with the developer on 18 Dec 2026. **Reason:** the same rule as the Provider's app; a Customer who switches to another app for a moment (to reply to a text) does not reconnect, and each reconnect's negotiate counts in the public limit of 60 requests a minute per IP shared with the version check; the replica can still scale to zero 30 s later. Nothing is lost: an event while hidden is ignored, as the check runs only when visible, and the return to the tab checks at once, as today. The 60 s timer still stops at once when hidden, as today.
7. **E2, 10 minutes while connected (point 4).** **Reason:** the card's rule; a time-expired link is the one change with no event. After a check that fails with no `404` or `410` (`429`, `5xx`, no network), the timer checks every 60 s until a check works, and an event already acted on checks again (from Andriy Kravchenko's review of PR #693).
8. **New link after Revise or Move to Active (point 5): no code.** **Reason:** T1 sends `VersionChanged` for each document the action changes; the old page checks with its old token, gets `404` and shows "This link has expired.". A test pins it.
9. **CSP (point 7): no change.** **Reason:** T2 adds `${API_WS_ORIGIN}`, the API host with `wss://` and no path, to `connect-src`, so it allows `/hubs/customer` as well as `/hubs/provider`; `${API_URL}` already allows negotiate and Long Polling. The same nginx header covers `/e` and `/i`. Checked on staging on Safari iOS and Chrome Android.
10. **Service worker: `?ngsw-bypass=true` in the hub URL, as T2.** **Reason:** the worker is off when the app starts on a link, but a phone that has the Provider's app installed already has it, and it would see negotiate and the long polls.
11. **No connection is no error.** **Reason:** a library that does not load, a refused negotiate (`429`), `false` or a drop leave the page polling as today, with nothing shown.

## 5. Risks and impact
1. **T2 not merged.** T4's build needs T2's package, factory, contract and stand-in. Waiting is the plan; a change in T2's review that touches the factory reaches T4 too. A contract change needs T1, T2 and T4 together; a test parses the contract's JSON examples.
2. **Changes in files of other developers.** `customer-version-watch.ts` and its spec and both pages are Nazarii Horchynskyi's (with Andriy Kravchenko's later changes in the pages); `realtime-connection.ts` and `realtime-contract.ts` are Andriy Kravchenko's (T2). Both are told before the build.
3. **Existing behaviour.** The 60 s check, the return check, the banner, Refresh, the cards, the answers and their `409` handling do not change; the existing specs of the watch and both pages must stay green with the connection off (`REALTIME_CONNECTION` is null in specs by default, T2). The idle count moves from beats to elapsed time; its existing test pins the 60 minutes. The two "one check at a time" tests of 4.7-T2 were changed after Andriy Kravchenko's review, as a return to the tab while a check is on its way now runs one more check after it.
4. **The public rate limit.** Negotiate and every long poll count in the same 60 a minute per IP as the version check. A Long Polling page or many Customers behind one carrier IP can reach it; a refused negotiate leaves the page polling, a refused check is ignored as today. Decision 6 keeps reconnects down.
5. **The document token.** It goes only in `Watch`, inside the connection, never in the URL; SignalR's logging is off (T2), and the page never logs it.
6. **Cost.** An open socket keeps the API replica awake; closed when hidden, idle or on a card. 20 connections per IP is T1's limit: a 21st page polls.
7. **Bundle.** About 16 kB more per link, after the document shows; the lint rule of T2 fails a static import.
8. **`main` and `feature/live-updates`.** The pages and the watch are the same in both (one comment differs); `package.json` and its lock differ (Angular 22.3 and `typescript-eslint` updates in `main`). T4 adds no package, so it adds no new conflict; the sync is needed before `feature/live-updates` goes to `main`, not for this task.
9. **Tests.** Fake time for the 10-minute and 60 s timers, the 30 s close and idle; T2's stand-in for the connection, `Watch` answers and events.

## 6. Technologies
- Angular 22, TypeScript 6, RxJS 7; Vitest.
- `@microsoft/signalr` – 11.0.0 (added by T2; dynamic `import()`).
- Angular service worker (`ngsw-bypass`); nginx CSP from T2.

## 7. Questions for the BA/QA intern
None.

## 8. Estimate
2.5 Hours.

- Failing tests (`Watch` once and again after a reconnect, events and versions, `false`, timers, hidden and idle, no connection, the old link after Revise): 1 h;
- the contract additions, the factory's optional token and `invoke`, the connection in the watch and the pages' one line: 1 h;
- bundle check, `npm run check`, `npm audit`, `.claude/rules/client.md`, the staging check: 0.5 h.
