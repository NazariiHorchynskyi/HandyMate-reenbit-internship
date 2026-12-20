---
title: 'Live updates T2. Client: the connection, the bell and the tab dots'
type: 'feature'
created: '2026-12-18'
status: 'done'
baseline_commit: '6fccd25a2ef69918e2174ad0d6a128477eb367fb'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story7/design-note-live-updates-client-connection-bell-and-tab-dots.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Provider's app learns about a Customer's answer only by polling (`has-new` every 60 s, tab news once per visit), so the bell, the tab dots and the open Notifications screen lag. Issue #669, Story 6.7.

**Approach:** Build the approved Design Note (decisions A2, B2, C2, D2, E2): a `RealtimeService` provided by `ProviderShell` connects to T1's `/hubs/provider`; `NotificationCreated` is a hint that makes the bell, the Estimates & Invoices tabs and the Notifications screen read the REST endpoints they already use. Client only. Tests first; **nothing is committed** until the developer says so.

## Boundaries & Constraints

**Always:**
- `shared/realtime/realtime-contract.ts`: hub path `/hubs/provider`, event `NotificationCreated`, type `NotificationCreatedEvent { notificationId, type, tab: 'estimates'|'invoices', documentId, jobId, occurredAt }` and a parser that returns `null` for anything else (a test parses the JSON example of T1's `RealtimeContractTests`).
- `REALTIME_CONNECTION` token (pattern of `WEB_LOCKS`): a factory `(url, options) => RealtimeConnection` doing `import('@microsoft/signalr')` and returning `start`, `stop`, `on`, `onclose`, `onreconnecting`, `onreconnected`, `state`. Builder: `{apiBaseUrl}/hubs/provider?ngsw-bypass=true`, WebSockets then Long Polling, `withCredentials: false`, `withAutomaticReconnect([0, 2000, 10000, 30000])`, JSON.
- `accessTokenFactory` = the interceptor's `tokenAfterRefresh` logic (exported and shared, not copied): valid token, else `refresh()` + latest token, else `redirectToSignIn()` and the start fails. A failed start (401 included) gets no loop: one try per trigger.
- `RealtimeService`: `notifications$` (deduped by `notificationId`, last 50 kept), `connected` signal, `reconnected$` (after every reconnect or restart, not the first start). Starts only while visible; hidden → `stop()` after 30 s, visible before → cancelled; visible after a stop or `pageshow` with `persisted` → `start()`. After the automatic delays give up (`onclose`), the next `NavigationEnd` to another path or return to visible starts it again. Destroyed with the shell (Sign out) → `stop()`. A library that fails to load: nothing shown, polling only.
- Bell (`NotificationDotService`): an event sets `hasNew` true (`clear()` still wins over a read in flight); the 60 s timer runs only while not `connected()`; `reconnected$` → one read; reads on navigation and return unchanged.
- Estimates & Invoices page: an event → `news[tab] = true`, the tab leaves `shown`, its kept rows are dropped; rows on screen stay; no `seen` for it; `reconnected$` → one `news` read. The dot goes as today when the list is read again.
- Notifications page: an event or `reconnected$` while loaded → one more `POST /api/notifications`, no skeleton, new cards on top skipping known ids, `dot.clear()` on success, a failure ignored; one call at a time, events during a call set one follow-up; See all inactive during any call; the status region says the total.
- nginx: `connect-src` gets `wss://` + the `API_URL` host, derived from `API_URL` (no new setting in Bicep, CI or Compose); the service worker leaves the hub alone via `ngsw-bypass`.
- `package.json`: `@microsoft/signalr` 11.0.0 in its own lazy chunk; the initial bundle does not grow. `.claude/rules/client.md` and `CLAUDE.md` Tech Stack mention it.

**Never:** change the server, `openapi.json` or `api/generated/`; live updates of lists, documents, Job or Edit forms (T3) or the Customer's page (T4); show an error for a missing connection; replay events; send `seen` on an event; put a token in a log; commit.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Event, bell | connected, `NotificationCreated` | dot on, no `has-new` read | malformed payload ignored |
| Duplicate | same `notificationId` twice | one reaction | — |
| Event, open Invoices tab | page on Invoices, event `tab: invoices` | Invoices dot, list unchanged, no `seen`; switch away and back reads again | — |
| Event, Notifications | loaded with 2 cards, event | one `POST`, new cards on top, no skeleton | failure: cards stay |
| Two events during a call | call in flight, 2 events | exactly one follow-up `POST` | — |
| Hidden | hidden 29 s / 31 s | connected / `stop()` | — |
| Reconnect | `onreconnected` or restart after stop | one `has-new`, one `news` (page open), one `POST` (Notifications open) | — |
| Timer | connected / not connected, 60 s visible | no read / one read | — |
| Token | expired token, refresh fails | sign-in opened, no retry loop | — |
| No library | `import()` rejects | app polls as today | nothing shown |

</frozen-after-approval>

## Code Map

- `src/app/shared/realtime/` (new) -- `realtime-contract.ts`, `realtime-connection.ts` (token + SignalR factory, the only file importing the library, dynamically), `realtime.service.ts`, `realtime.testing.ts` (fake connection: emit events, close, reconnect), specs. `shared/` never imports `layout/`.
- `src/app/auth/auth.interceptor.ts` -- export `tokenAfterRefresh` (or move it to `auth/access-token.ts`) and reuse it in the factory; behaviour unchanged.
- `src/app/layout/provider-shell/provider-shell.ts` (+ spec) -- add `RealtimeService` to `providers` and inject it once (as `NotificationDotService` at line 110) so it starts with the shell.
- `src/app/shared/notifications/notification-dot.service.ts` (+ spec) -- inject `RealtimeService` `{ optional: true }`; merge the event (`set(true)` path) and `reconnected$` (read) into the existing `switchMap`; `interval` only while visible and not connected (`toObservable(connected)`). Keep the `clear()` rule.
- `src/app/features/estimates-and-invoices/estimates-and-invoices-page/estimates-and-invoices-page.ts` (+ spec) -- `news`, `shown`, `kept` exist; add the event handler and the `reconnected$` → `readNews()`. Update the class comment ("no `seen` on an event").
- `src/app/features/notifications/notifications-page/notifications-page.{ts,html}` (+ spec) -- `load()`/`latestCall` exist; add a quiet refresh with an in-flight flag and one follow-up; merge cards by `id` on top; `loading` for See all covers the quiet call; update the "one call" comment.
- Specs that run the real shell (`provider-shell.spec.ts`, specs using `answerHasNew`) -- provide the fake `REALTIME_CONNECTION` (or `null`) so no real `import()` runs in tests.
- `nginx/15-api-ws-origin.envsh` (new, executable) -- exports `API_WS_ORIGIN` = `API_URL` with `https://` → `wss://`; the nginx image sources `*.envsh` in `/docker-entrypoint.d/` (a plain `.sh` export does not reach the template step). `nginx/default.conf.template` -- `${API_WS_ORIGIN}` in `connect-src`. `Dockerfile` -- one `COPY --chmod=755` line. `10-check-api-url.sh` already validates `API_URL`.
- `ngsw-config.json` -- no change (`ngsw-bypass` is a query value).
- `package.json`/`package-lock.json` -- `@microsoft/signalr` 11.0.0 (deps `ws`, `node-fetch`, `eventsource`… are Node-only; the browser build must not pull them; check the build output).
- `.claude/rules/client.md`, `CLAUDE.md` -- Tech Stack row and `shared/realtime/` folder.
- Reuse: `WEB_LOCKS` (`auth/auth.service.ts:46`), visibility pattern of `NotificationDotService`, `API_BASE_URL`.

## Tasks & Acceptance

**Execution:**
- [x] `package.json` -- `npm install @microsoft/signalr@11.0.0 --save-exact`.
- [x] `shared/realtime/*` -- stubs with final signatures and the fake connection, so specs compile.
- [x] Specs: `realtime-contract.spec.ts`, `realtime.service.spec.ts` (start when visible, 30 s stop, pageshow, restart after close, dedupe, token, no library, Sign out), `notification-dot.service.spec.ts`, `estimates-and-invoices-page.spec.ts`, `notifications-page.spec.ts`, `provider-shell.spec.ts` -- the matrix with fake time; run, see the new ones fail on assertions.
- [x] Implement `shared/realtime/*`, the token export, the shell provider.
- [x] Bell, Estimates & Invoices page, Notifications page -- the listeners.
- [x] nginx envsh, template, Dockerfile.
- [x] `.claude/rules/client.md`, `CLAUDE.md`.

**Acceptance Criteria:**
- Given the build, when `npm run check` runs in `src/client`, then format, lint, every test and the build pass, the initial bundle does not grow by more than a few kB, and SignalR is in a lazy chunk.
- Given the web image started with `API_URL=https://api.example.com`, when the CSP header is read, then `connect-src` contains `wss://api.example.com`.
- Given `npm run api:generate`, then `src/app/api/generated` has no diff.

## Implementation Notes

- `@microsoft/signalr` installed with the pinned npm 12.2.1 (`npx npm@12.2.1`): the local npm 11.5.2 rewrote unrelated lockfile entries (dropped `libc` fields and `@emnapi/*`); with 12.2.1 the lockfile only gains the new packages.
- `REALTIME_CONNECTION` is `RealtimeConnectionFactory | null`; the factory is async (`Promise<RealtimeConnection>`) because of the dynamic `import()`. Logging is `LogLevel.None` so SignalR never prints a WebSocket URL with the token; the browser itself still prints the full URL when a WebSocket fails (design note, risk 4).
- Specs: instead of editing every spec that runs the real shell, `angular.json` `test.options.providersFile` (`src/test-providers.ts`) gives every spec `REALTIME_CONNECTION: null` (no `import()`, the app polls as before); live updates specs override it with `realtime.testing.ts`.
- `tokenAfterRefresh` moved to `auth/access-token.ts` (with `validOrRefreshedToken`), imported by the interceptor and `RealtimeService`; behaviour unchanged.
- Estimates & Invoices: the `news` read after a reconnect treats a tab with news like an event (dot, out of `shown`, kept rows dropped), so an answer missed during the gap shows its dot also on a tab already shown.
- Notifications: an event during the first load or Try again also sets the one follow-up (run once the answer is loaded); an event after a failed read sends nothing (Try again is the way). Try again is ignored while a call is on its way.
- Library that fails to load: no new try until the shell starts again (the browser caches a failed module import anyway).

## Spec Change Log

- 2026-12-18, after `bmad-review` (the developer chose the fixes); where this differs from the frozen part, this is what was built:
  - `reconnected$` is now `catchUp$` and fires each time the hub connects, the first start too: an answer between the first reads and the connection was missed.
  - A `401` is seen by a wrapped SignalR `HttpClient` (`onUnauthorized`), as the library's negotiate error has no status; it also covers automatic reconnects. `validOrRefreshedToken` is gone, `RealtimeService.token()` does its work.
  - A stop of a hidden app no longer breaks or loses a start asked for on return; a `pageshow` or a `401` in a hidden app starts nothing.
  - Notifications: the quiet `POST` waits while the app is hidden; See all keeps the focus while inactive.
  - Estimates & Invoices: `news` that comes during a tab's list read or `seen` call is read again after it (replaces the rejection in row 5 below).
  - ESLint rejects a static import of `@microsoft/signalr`. Row 21 below is fixed, not deferred.
  - Known risk, accepted: a dot cleared on another device stays while connected (design note, section 5).

## Review Triage Log

| # | Layer | Finding | Verdict | Route | Evidence |
|---|-------|---------|---------|-------|----------|
| 1 | verification-gap | CI smoke test does not check `wss://` in `connect-src` | medium | patch | `ci-cd.yml` web-image step checks only `https://` hosts and `BLOB_ORIGIN`; an unsourced `.envsh` passes. |
| 2 | verification-gap | `createSignalRConnection` is run by no test | medium | patch | only the definition references it; every spec uses null or the fake. |
| 3 | edge-case | event during the tab's list GET: older rows kept, `seen` sent, dot gone | medium | patch | `keptOrRead` `tap` runs `kept.set` + `markSeen` after `newAnswerOn`. |
| 4 | edge-case + blind | first `news` answer overwrites a dot an event set meanwhile | medium | patch | `readNews({ afterGap: false })` uses `news.set`. |
| 5 | edge-case | reconnect `news` answering after `markSeen` brings a dot back | low | reject | spurious dot only, needs extra state; the next read clears it. |
| 6 | edge-case | leaving during a quiet `POST` drops rows marked read | low | reject | the same accepted risk as the first call (See all is inactive); Back and the tab bar cannot be held. |
| 7 | edge-case | a hung quiet `POST` keeps See all inactive | low | reject | no request in the app has a client timeout; the first call has the same shape. |
| 8 | edge-case | `redirectToSignIn` may run on several reconnect tries | low | reject | the redirect destroys the shell, which stops the connection. |
| 9 | edge-case | a trigger during a failing start is lost | low | reject | the next navigation or return tries, polling covers the gap. |
| 10 | blind | no catch-up read after a start that follows a failed first start | medium | patch | `reconnected$` needs `startedOnce`, set only on success; the timer stops on connect. |
| 11 | blind | one failed chunk load disables live updates for the session | false | reject | a failed dynamic `import()` is cached by the browser's module map, so a retry fails the same way. |
| 12 | blind | tapping the open tab with a dot does nothing | false | reject | decision D2 (BA): the dot stays until the list is read again. |
| 13 | blind | See all silently inactive during a quiet call | false | reject | decision 12 of the design note. |
| 14 | blind | a background token failure redirects to sign-in mid-task | false | reject | decision 8: else `redirectToSignIn()`; the session has ended either way. |
| 15 | blind | a 401 on negotiate with an unexpired token is never refreshed | medium | patch | decision 8 asks for one refresh on a negotiate 401; `start()` only fails. |
| 16 | blind | dot off while a follow-up's row stays unread | false | reject | leaving the screen is a `NavigationEnd`, which reads `has-new`. |
| 17 | blind | unused hold helpers; destroy-during-start branch untested | low | patch | `holdStarts`/`finishStart` unused; direct to test or delete. |
| 18 | blind | `RealtimeService` stand-in copied into three specs | low | patch | inline `useValue` objects are not tied to the service type. |
| 19 | blind | contract pinned by a copied string | low | reject | the design note's chosen check (risk 8). |
| 20 | blind | `RealtimeConnection.state` typed `string` | low | patch | a direct type correction. |
| 21 | blind | `client.md` says only eight `shared/` folders call the API | low | defer | the fix edits an agent-context file. |
| 22 | blind | two `has-new` reads on return after a stop | low | reject | `switchMap` cancels the first; saving it adds state. |

## Design Notes

- `.envsh` over a template include: the nginx image's entrypoint sources an executable `*.envsh` in the entrypoint's shell, so the export reaches `20-envsubst-on-templates.sh` (risk 2 of the note); no new setting anywhere.
- Event for the open tab (D2): the dot stays until the list is read again; replaces item 9 of the issue.

## Verification

**Commands:**
- `cd src/client && npm run check` -- expected: all pass.
- `cd src/client && npm audit --audit-level=high` -- expected: no high findings.
- `cd src/client && npm run api:generate && git diff --exit-code -- src/app/api/generated` -- expected: no diff.
- `docker build --target web -t web-check src/client` then run with `API_URL`, `BLOB_ORIGIN`, `HSTS_MAX_AGE` and `curl -I` -- expected: `wss://` origin in `connect-src` (if Docker is available).

**Manual checks:**
- Staging, a Customer approves an estimate: the bell's dot appears within seconds; with Notifications open, the card appears on top.
- Staging, service worker active, WebSocket blocked in the browser: negotiate and the long polls are not served by the worker, and an event still arrives.
- Staging, the app kept open past the access token lifetime: the hub closes the connection, the app reconnects with a fresh token, and the next answer's dot still appears within seconds.
