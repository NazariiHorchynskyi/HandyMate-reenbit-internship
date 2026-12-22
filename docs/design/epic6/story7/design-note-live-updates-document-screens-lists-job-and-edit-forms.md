# Design Note: Live updates T3. Server and client: live document screens, lists, Job and the Edit forms
**Task:** [Live updates T3. Client: live document screens, lists, Job and the Edit forms of #634](https://github.com/Reenbit/camp-2026-mmartsinko/issues/670) (Story 6.7: "Notifications in the app")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-12-21

## 1. What this touches
Today a Provider's screen shows a change made by the Customer or on another device only after a reload, a navigation or a refused Save. T1 (#668) gave the Provider hub only `NotificationCreated`, and `VersionChanged` goes only to the Customer hub, so nothing tells the Provider's app that an Estimate or an Invoice changed. This task adds a `DocumentChanged` event on the existing Provider hub (server) and uses it on four kinds of screen (client):
- **Estimate and Invoice screens:** an info banner "This estimate was just updated." / "This invoice was just updated." with **Refresh**.
- **Estimates / Invoices lists, the Jobs list and the Job screen:** a quiet re-read, keeping `?q=`, the tab and the scroll.
- **Estimate and Invoice forms (#634):** the amber "This was changed on another device. Reload to see the latest." banner at once, not only after Save.

**An event is a hint, not data,** as in T1: ids, the change and the version; the screen reads through the REST endpoints it already uses. The steps: fix and clean the existing T1 tests, then the failing tests, then the server build, then the client build. No mockups: the banners are the existing `app-banner` variants.

**Changes, server:** `RealtimeContract.cs` (the event and its message); `Application/Realtime` (a `RealtimeDocumentChange` record and a `DocumentChange` enum); `IRealtimePublisher` and `HubRealtimePublisher`; the publish call in 18 handlers (13 of T1 change their call, 5 get one: Create estimate, Create invoice, Create invoice from estimate, both Generate link); `JobDocumentVersions`; the T1 tests of these handlers and of the publisher (`*CommandHandlerTests.Realtime.cs`, `HubRealtimePublisherTests`, `RealtimeContractTests`). No new endpoint, table or migration; `openapi.json` unchanged.

**Changes, client:** `realtime-contract.ts` (`DOCUMENT_CHANGED_EVENT`, `DocumentChangedEvent`, `parseDocumentChanged`), `RealtimeService` (`documentChanges$`, `documentChanges(kind, id)`, `jobChanges(jobId)`), `realtime.testing.ts`; `estimate-page`, `invoice-page`, `estimates-and-invoices-page` and `document-list-tab`, `job-page`, `jobs-page`, `document-form-page`; EXPERIENCE (the texts); `.claude/rules/client.md` and `server.md`.

## 2. Data flow
**Server**
1. The Provider (any device) or the Customer (a link) saves a change of an Estimate or an Invoice through one of the handlers below. The checks, the save and the retry loop are as today.
2. Only after the save returns `Saved`, once, the handler calls `realtime.DocumentChangedAsync(change)` for each document it changed. `change` holds the kind, document id, Job id, the document's Provider id (from the saved document, never from `ICurrentProvider`), the change and the saved version (`null` after a delete).

   | Action | `change` | Customer hub `VersionChanged` (T1, unchanged) |
   | --- | --- | --- |
   | Create estimate, Create invoice, Create invoice from estimate | `Created` | no |
   | Update estimate / invoice | `Edited` | yes |
   | Generate link (estimate / invoice), only when it saved | `LinkGenerated`, version unchanged | no |
   | Revise estimate / invoice | `Revised` | yes |
   | Delete estimate / invoice | `Deleted`, `null` | yes, `null` |
   | Paid in cash | `PaidInCash` | yes |
   | Customer approves / rejects an Estimate | `Approved` / `Rejected`; plus invoice `Created` when the approval makes the Invoice | yes, for the Estimate |
   | Customer pays / rejects an Invoice | `Paid` / `Rejected` | yes |
   | Cancel job / Move to Active | `Canceled` / `MovedToActive`, each document whose version rose | yes |
   | Delete job | `Deleted`, each document it deleted | yes, `null` |
   
3. The publisher sends `DocumentChanged { kind, documentId, jobId, change, version }` to `provider:{providerId}`, and, for the changes marked "yes", `VersionChanged { version }` to `doc:{kind}:{documentId}`, exactly as T1 does today. A Customer answer also sends `NotificationCreated` as today. A failed send is logged with ids only and swallowed.

**Client**
1. `RealtimeService` listens for `DocumentChanged` next to `NotificationCreated`, parses it (a payload that is not the contract is dropped), drops a repeat of the same `documentId`, `change` and `version` (the last 50 kept) and puts it on `documentChanges$`. Screens take `documentChanges(kind, id)` or `jobChanges(jobId)`.
2. Each screen gathers the events for 300 ms, then acts once; one action at a time, with one follow-up if more come meanwhile. While its own request is in flight (Generate link, Paid in cash, Cancel job, Save, …) it holds the events and decides after its own answer is on screen.
3. **The own-change rule:** an event is skipped when the screen already shows that document at that version or above (or, for `Deleted`, does not show it). `LinkGenerated` keeps the version, so on a document screen it counts only when the screen shows no working link.
4. **Estimate / Invoice screen:** a counted event shows the info banner with **Refresh**; Refresh reads `GET /api/estimates/{id}` or `/api/invoices/{id}` once and the banner goes. `Deleted` shows the not-found state at once (section 4, decision 9). An open "Paid in cash?" confirm stays; the banner shows above it. The Estimate screen also hears its Job's Invoice `Created` and `Deleted`, which change its lock (`hasInvoice`) with no Estimate event, and shows the same banner when the lock it shows would change.
5. **Estimates / Invoices lists:** an event of the open tab's kind re-reads the list quietly: no skeleton, the rows are swapped, `?q=`, the grouping and the scroll stay. An event of the other kind drops that tab's kept rows, so a switch reads it fresh.
6. **Job screen:** an event with its `jobId` re-reads the Job quietly (no "Loading the latest…" dimming): status, the Estimate and Invoice parts, Add estimate / Add invoice and Profit. An open menu, confirm or sheet stays; the read waits until it closes. A `404` shows "This job no longer exists." as today.
7. **Jobs list:** any event re-reads the list quietly, keeping `?tab=`, `?q=` and the scroll (a payment moves a Job to Completed, a new document changes `hasEstimate` / `hasInvoice`).
8. **Estimate / Invoice form:** an event for the document being edited or revised, or a `Created` of either kind for the Job of a New form (a Job with an Invoice takes no new Estimate, one with an Estimate no new Invoice): a form with nothing typed follows #634 at once (the re-read decides: leave with its toast, leave because it is gone, or reload the form); a form with typed changes shows the amber banner and keeps the text; its Reload and Save follow #634 as today. After each (re)connect a form also reads once: with nothing typed the same #634 re-read, with typed changes one quiet read (the saved document's version, or the Job of a New form) that only shows the amber banner when it finds a change.
9. After each (re)connect (`catchUp$` of T2), nothing is replayed: the lists, the Job and the Jobs list re-read quietly once; a document screen reads once and shows the banner if the version is above the one shown.

## 3. Alternatives

### A. The publisher's port
#### Option A1: a second method, `DocumentChangedAsync`, next to `VersionChangedAsync`
- **Pros:** T1's handler tests stay as they are; each call is small.
- **Cons:** 13 handlers make two calls with the same ids; a handler can send one and forget the other (T1's risk 1, twice); the T1 tests that expect exactly one call change anyway.
#### Option A2: one method, `DocumentChangedAsync(RealtimeDocumentChange)`, that replaces `VersionChangedAsync`; the publisher sends both messages
- **Pros:** one call per changed document; which changes reach the Customer hub is one rule in one place (`RealtimeDocumentChange.RaisesVersion`), tested once; the Customer hub's messages are pinned by the publisher's tests.
- **Cons:** T1's handler tests move from `VersionChangedAsync` to `DocumentChangedAsync` (allowed, developer decision, 21 Dec 2026); a mistake in the rule would change what T4's page gets.

### B. The device that made the change
#### Option B1: on the client: hold events while the screen's own request is in flight, then the own-change rule (version, link)
- **Pros:** no server change, no header; also covers a Customer's answer and another device; works when the event comes before the HTTP answer.
- **Cons:** each screen has to know its own requests; `LinkGenerated` needs its own rule.
#### Option B2: the client sends its hub connection id in a header; the server sends with `GroupExcept`
- **Pros:** the device never gets its own event.
- **Cons:** a header on every changing request, read in Api and carried to the publisher; a connection that reconnects gets a new id, so a request sent before it still echoes; the client still needs B1's version rule for the Customer's and other devices' repeats.

### C. One event or one per kind
#### Option C1: `DocumentChanged` with `kind`
- **Pros:** the issue's contract; one parser; the Job screen and the Jobs list take both kinds from one stream.
- **Cons:** each list filters by `kind`.
#### Option C2: `EstimateChanged` and `InvoiceChanged`
- **Pros:** a list subscribes only to its own.
- **Cons:** two names, two parsers, two tests for the same shape. A separate hub per kind was ruled out when the issue was written: it would double the connections and lose the order between an Estimate's and an Invoice's events.

### D. A Job's changes with no document
Cancel job, Move to Active, Delete job and Edit job of a Job without an Estimate or Invoice send no `DocumentChanged`.
#### Option D1: out of scope; the screens find it on their next read
- **Pros:** the issue's scope; no second event.
- **Cons:** another device's Job screen and Jobs list stay old until a navigation; an action there gets the existing "changed on another device" answer.
#### Option D2: a `JobChanged` event
- **Pros:** the Job screen and Jobs list are complete.
- **Cons:** a fourth event, more handlers (Create job, Edit job, Visits, Expenses, which change Profit), more tests; the issue keeps live Jobs, Visits and Expenses out.

### E. An event on an open form
#### Option E1: always only the amber banner
- **Pros:** simplest; never navigates.
- **Cons:** a form with nothing typed asks for a Reload it does not need; a New form of a Job that got its document meanwhile waits for a Save to learn it.
#### Option E2: nothing typed → #634 at once; typed changes → the amber banner
- **Pros:** the issue's "#634 case 1 at once" for a New form; typed text is never lost; reuses #634's re-read and toasts.
- **Cons:** two paths to test.

## 4. Chosen approach and why
1. **A2, one call.** **Reason:** the same ids are sent to two hubs, so one call with one rule for the Customer hub is less to forget; the publisher's tests pin that `VersionChanged` is sent for exactly the changes T1 sends today, with the same JSON, so T4 sees no change. T1's tests may be changed (developer decision, 21 Dec 2026).
2. **A first step that fixes and cleans the existing T1 tests, in its own commit, before the failing tests.** **Reason:** the developer's decision (21 Dec 2026). The T1 tests are reviewed for what is wrong today, independent of this task (a wrong expected version, a check that passes for the wrong reason, a sleep instead of a wait, a duplicate case), and fixed; they stay green against the current code. Their move to `DocumentChangedAsync` is then part of the failing tests, so the diff of each step shows one kind of change.
3. **B1, on the client.** **Reason:** the version and the hold already cover every own action of the screens that show a banner; the Edit forms are their own routes, so the document screen is not on screen during a Save there. No server work, no header to log or forget.
4. **C1, `DocumentChanged` with `kind`.** **Reason:** the issue's contract and one stream for the Job screen; the `kind` type is T4's `CustomerDocumentKind`.
5. **D1, out of scope.** **Reason:** the issue keeps a Job's own fields, Visits and Expenses out; it is a question for the BA (section 7) and a follow-up if needed.
6. **E2.** **Reason:** the issue asks for #634 case 1 at once and for typed text never lost; E2 gives both.
7. **`LinkGenerated` keeps the version** (T1: a link does not change the document). **Reason:** raising it would make the Customer's page and every open form think the document changed. The document screen counts it only when it shows no working link; the lists and the Job read quietly anyway.
8. **The Paid Invoice of a Cancel job:** `JobDocumentVersions` already sends only for documents whose version rose; the same rule is kept for `DocumentChanged`. A Paid in cash or a Customer's payment completes the Job: its Invoice event (`jobId`) refreshes the Job screen and the Jobs list.
9. **A deleted document shows a not-found state, as the Job's:** "This estimate no longer exists." / "This invoice no longer exists." with Back. **Reason:** today a `404` on these screens is the generic "Couldn't load. Check your signal and try again.", which is wrong for a deleted document; the same state is used for a `404` read. Texts confirmed with the BA (section 7).
10. **The banner:** the info `app-banner` with `actionLabel="Refresh"` and one line, "This estimate was just updated." / "This invoice was just updated."; not `CustomerUpdatedBanner`, whose second line is the Customer's wording.
11. **Debounce and coalescing:** a 300 ms timer per screen, then the "one at a time and one follow-up" pattern of `CustomerVersionWatch` and the Notifications screen; no RxJS operator is added for it.
12. **The open tab's dot (T2):** the quiet re-read of the open tab is a read of the list, so it marks the tab seen, as Try again does; the new row is on screen now, which was the reason for keeping the dot (T2, D1). Confirmed with the BA (section 7).
13. **No connection is no error:** without the hub every screen works as today.

## 5. Risks and impact
1. **T1's tests and the Customer hub.** A2 changes 13 handlers' calls and their tests (allowed); the first step fixes the T1 tests that are wrong today, so they are a trustworthy base before they move; a mistake could stop or add a `VersionChanged` for T4's page. The publisher's tests pin, change by change, whether `VersionChanged` goes and with what JSON; T1's hub tests stay unchanged and must stay green.
2. **A missed publish call.** 18 handlers; each saving action has a test that expects exactly one `DocumentChangedAsync` per changed document, and refused actions and lost saves none.
3. **Isolation.** The group comes from the saved document's Provider; the public handlers never use `ICurrentProvider`. Tested with two Providers.
4. **A save must not fail on a send.** The publisher catches and logs, as in T1; the test with a throwing publisher covers the new event.
5. **The own change.** An event can arrive before the HTTP answer; the hold covers it. A missed hold shows a banner for the Provider's own change, harmless but confusing; each screen's own actions have a test.
6. **Typed text.** An event must never navigate a form with typed changes; tested on New, Edit and Revise forms of both kinds.
7. **Lost events.** No replay (T1); the read after each reconnect covers what came while not connected. A document screen has no poll: with no connection it stays as it was until a navigation, as today.
8. **Load.** Each event makes each open screen of each of the Provider's devices read once; the 300 ms gathering keeps a Cancel job (two events) to one read. A one-person business makes few changes a minute.
9. **Quiet reads.** The lists and the Job must not show a skeleton or dim, and must keep the scroll; the list's kept rows, the `answers` counter and `seen` of T2 must keep working. Covered by the existing specs of the Estimates & Invoices page and new ones.
10. **Base on T4.** T4 is in review; a change there in the contract or the connection reaches this task. This branch is rebased on T4's top branch and on `feature/live-updates` once T4 merges.
11. **Existing behaviour.** The REST endpoints, the Customer hub's messages, the bell, the tab dots and #634's flows are unchanged; the screens only add triggers. A `404` on a document screen changes from the generic error to the not-found state (decision 9).

## 6. Technologies
- .NET 10, ASP.NET Core SignalR (shared framework, no new package); xUnit, NSubstitute, Testcontainers, `Microsoft.AspNetCore.SignalR.Client` in the API tests, as in T1.
- Angular 22, TypeScript 6, RxJS 7; Vitest.
- `@microsoft/signalr` – 11.0.0 (added by T2; no change).

## 7. Questions for the BA/QA intern
- **Requirements:** a document screen shows a banner with Refresh, while the lists, the Job screen and the Jobs list refresh by themselves (the issue's proposal). Confirm.
- **Requirements:** a deleted Estimate or Invoice shows "This estimate no longer exists." / "This invoice no longer exists." with Back, like the Job's. Confirm the texts.
- **Acceptance criteria:** the quiet re-read of the open Estimates or Invoices tab clears its dot, since the new row is on screen (decision 12). Confirm, as it changes the T2 rule "the dot stays until the list is read again" only in that the re-read now happens by itself.
- **Future considerations:** a Job's own changes with no document (Cancel, Move to Active, Delete or Edit job, Visits, Expenses) stay not live (decision 5). Confirm that it can be a follow-up.

## 8. Estimate
9 Hours.

- Fix and clean the existing T1 tests (handlers, publisher, contract), green against the current code: 1 h;
- failing tests, server (the contract JSON, the publisher's two hubs, one event per action in 18 handlers, nothing on refused actions and lost saves, two Providers, T1's tests moved to `DocumentChangedAsync`): 1.5 h;
- failing tests, client (the service, both document screens, both lists, the Job screen, the Jobs list, the forms, no connection): 2 h;
- server build (the record and enum, the port, the publisher, the handler calls): 1.5 h;
- client build (the contract and service, the banner and not-found state, the quiet reads, the forms, the texts in EXPERIENCE): 2.5 h;
- checks (`dotnet test`, `npm run check`, `npm audit`), the rules, the staging check with two phones: 0.5 h.
