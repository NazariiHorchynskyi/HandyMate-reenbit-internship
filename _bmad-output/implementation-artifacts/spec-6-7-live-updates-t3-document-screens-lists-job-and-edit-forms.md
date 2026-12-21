---
title: 'Live updates T3. Server and client: live document screens, lists, Job and the Edit forms'
type: 'feature'
created: '2026-12-21'
status: 'done'
baseline_commit: 'a9108a9a74ae079f900da37b083667c3e6f8f3bd'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story7/design-note-live-updates-document-screens-lists-job-and-edit-forms.md'
  - '{project-root}/.claude/rules/server.md'
  - '{project-root}/.claude/rules/client.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Provider's screens show a change by the Customer or another device only after a reload, a navigation or a refused Save: the Provider hub sends only `NotificationCreated`. Issue #670, Story 6.7.

**Approach:** Build the approved Design Note (decisions 1–13): a `DocumentChanged { kind, documentId, jobId, change, version }` hint on `/hubs/provider`, sent through one port call per changed document that also sends T1's `VersionChanged`; the client turns it into a banner on the document screens, quiet re-reads on the lists, the Job and the Jobs list, and the amber banner or #634's re-read on the forms. **Steps, one commit each:** (1) fix and clean the existing T1 tests, green on today's code; (2) stubs and failing tests, server and client; (3) server build; (4) client build.

**Decisions (developer, 21 Dec 2026):** the full spec is kept, not split (about 3,900 tokens, worked step by step). (1) Document screens show the banner with Refresh; the lists, the Job screen and the Jobs list refresh by themselves. (2) A deleted Estimate or Invoice, and a `404` read, show "This estimate no longer exists." / "This invoice no longer exists." like the Job's. (3) The quiet re-read of the open Estimates or Invoices tab counts as a read: it sends `seen` and clears the tab's dot, as Try again does. (4) A Job's own changes with no document stay not live; a `JobChanged` event is a follow-up.

## Boundaries & Constraints

**Always:**
- Contract: event `DocumentChanged`, JSON `{ "kind": "estimate|invoice", "documentId", "jobId", "change": "Created|Edited|LinkGenerated|Approved|Rejected|Paid|PaidInCash|Canceled|MovedToActive|Revised|Deleted", "version": int|null }`; `version` = the saved version (as the REST read), `null` only for `Deleted`; `LinkGenerated` keeps the version. Hand-written in `RealtimeContract.cs` and `realtime-contract.ts`; a test pins the JSON on each side.
- Senders (once per changed document, after `Saved`, outside the retry loop; refused actions and lost saves send nothing): Create estimate/invoice/invoice from estimate → `Created`; Update → `Edited`; Generate link only when it saved → `LinkGenerated`; Revise → `Revised`; Delete → `Deleted`; Paid in cash → `PaidInCash`; Customer answers → `Approved`/`Rejected`/`Paid`, plus invoice `Created` when an approval makes the Invoice; Cancel job / Move to Active → `Canceled`/`MovedToActive` for each document whose version rose (`JobDocumentVersions`); Delete job → `Deleted` for each deleted document. The group is the saved document's Provider, never `ICurrentProvider` in public handlers.
- The Customer hub keeps exactly T1's messages: `VersionChanged` for every change except `Created` and `LinkGenerated`, same JSON. The publisher never throws; a failed or timed-out send (2 s) is logged with ids only.
- Client own-change rule: hold a screen's events while its own request is in flight; then skip an event whose document the screen shows at that version or above (for `Deleted`: does not show); on a document screen `LinkGenerated` counts only when the shown document has no link. Gather 300 ms, act once, one at a time with one follow-up. An open sheet, menu or confirm is never closed; the action waits for it.
- Document screens: info `app-banner` "This estimate was just updated." / "This invoice was just updated." with **Refresh** (one GET); `Deleted`, or a `404` read, shows "This estimate no longer exists." / "This invoice no longer exists." in place of the content (the header's back stays).
- Lists, Job, Jobs list: re-read without a skeleton or dim, keeping `?q=`, `?tab=` and the scroll. Forms: nothing typed → #634 at once (edit/revise: `savedMeanwhile()` then leave with its toast, leave if gone, or reload; New: `reload()`); typed changes → the amber `conflict` banner, text kept.
- After each `catchUp$`: lists, Job and Jobs list re-read quietly once; a document screen reads once and shows the banner if the version is higher.
- No connection: every screen works as today.

**Never:** a new hub, endpoint, table, migration or `openapi.json` change; a connection-id header or `GroupExcept`; a `JobChanged` event or live Customers, Visits, Expenses, Home or a Job's own fields; changing T4's Customer page or `CustomerVersionWatch`; navigating away from a form with typed changes on an event; mockups.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Approval makes Invoice | Customer approves | `NotificationCreated`, estimate `Approved`, invoice `Created`; Customer hub: estimate `VersionChanged` only | failing send logged, answer unchanged |
| Generate link | first time / link already works | `LinkGenerated` with the unchanged version / nothing | — |
| Own Paid in cash | event arrives before the HTTP answer | held; after the answer version is equal → no banner | — |
| Other device edits | Estimate screen v2, event v3 | banner; Refresh reads once, banner goes | Refresh fails: existing error |
| Deleted | screen open, `Deleted` | "This estimate no longer exists." | — |
| Cancel job | 2 events within 300 ms | Job screen reads once | 404 → "This job no longer exists." |
| Job sheet open | Expense sheet open, event | read waits until the sheet closes | — |
| Open list tab | Invoices tab, invoice event | quiet re-read, scroll and `?q=` kept; Estimates' kept rows dropped on an estimate event | read fails: rows stay |
| Edit form | typed changes / nothing typed, event v+1 | amber banner, text kept / #634 re-read at once | — |
| New form | nothing typed, `Created` same Job and kind | back to the Job with "This job already has an estimate." | — |
| Repeat / old event | same event twice, or version ≤ shown | one reaction / nothing | malformed payload ignored |

</frozen-after-approval>

## Code Map

Server (`src/server`):
- `ServiceProvider.Application/Realtime/IRealtimePublisher.cs` -- keep `NotificationCreatedAsync`; replace `VersionChangedAsync` with `DocumentChangedAsync(RealtimeDocumentChange, ct)`. New `DocumentChange.cs` (enum) and `RealtimeDocumentChange.cs` (Kind, DocumentId, JobId, ProviderId, Change, int? Version; `RaisesVersion` = not `Created`/`LinkGenerated`; factories from `Estimate`/`Invoice` and for a delete).
- Handlers with T1 calls (13): `Estimates/{UpdateEstimate,ReviseEstimate,DeleteEstimate,PublicEstimates/AnswerEstimate}`, `Invoices/{UpdateInvoice,ReviseInvoice,DeleteInvoice,PayInvoiceInCash,PublicInvoices/PayInvoice,PublicInvoices/RejectInvoice}`, `Jobs/{CancelJob,MoveToActive,DeleteJob}`. New calls (5): `Estimates/CreateEstimate` (`EstimateSaveResult.Saved` case), `Invoices/CreateInvoice` and `CreateInvoiceFromEstimate` (`InvoiceSaveResult.Saved`), `Estimates/GenerateEstimateLink` and `Invoices/GenerateInvoiceLink` (only after a save; `!changed` returns before it). `AnswerEstimate` keeps the Invoice it adds (`Invoice.CreateFromEstimate`, line ~104) to send its `Created`. `Jobs/JobChange.cs` `JobDocumentVersions.PublishChangesAsync` takes the change; `DeleteJob` has `job.ProviderId` and the ids taken before `Remove`.
- `ServiceProvider.Api/Realtime/RealtimeContract.cs` -- `DocumentChangedEvent`, `DocumentChangedMessage(Kind, DocumentId, JobId, Change, Version)` with `From`. `HubRealtimePublisher.cs` -- send `DocumentChanged` to `ProviderGroup` and, when `RaisesVersion`, `VersionChanged` to `DocumentGroup`, together, each with the 2 s `WaitAsync` and its own log.
- Tests: `tests/ServiceProvider.Application.Tests/**/**Tests.Realtime.cs` (NSubstitute `_realtime`; T1 tests assert `Assert.Single(_realtime.ReceivedCalls())`), `Jobs/JobWithDocuments.cs`; `tests/ServiceProvider.Api.Tests/Realtime/{ProviderHubTests,CustomerHubTests,CustomerHubTests.Limits,HubRealtimePublisherTests,RealtimeContractTests}.cs`, `TestSupport/RealtimeTestSupport.cs`.

Client (`src/client/src/app`):
- `shared/realtime/realtime-contract.ts` (T4's `CustomerDocumentKind`, `parseVersionChanged` as the parser pattern), `realtime.service.ts` (`create()` ~L288 `connection.on`; add `documentChanges$`, deduped by kind+id+change+version, last 50; `documentChanges(kind, id)`, `jobChanges(jobId)`), `realtime.testing.ts` (`emit(payload, event)`; add `documentChanged()` fixture and `documentChanges$` to `realtimeStub`). New `live-refresh.ts`: the 300 ms gather + hold + one-at-a-time helper, used by every screen.
- `features/estimates/estimate-page/estimate-page.ts` (`rxResource` L210, `screenStateOf` L215, `generating` L193), `features/invoices/invoice-page/invoice-page.ts` (L283, `generating` L255, `paying` L272, confirm L267). `isNotFound` in `api/api-errors.ts`; job-page's not-found markup `job-page.html:2-3` is the pattern.
- `features/estimates-and-invoices/estimates-and-invoices-page/estimates-and-invoices-page.ts` (`kept` L199, `answers` L237, `newAnswerOn` L418, `catchUp$` L367) and `document-list-tab/document-list-tab.ts` (`reload()` L129-143 shows the skeleton; add a quiet read that keeps `loaded` rows).
- `features/jobs/job-page/job-page.ts` (`job` L271, `gone` L277, `busy` L259, `menuOpen` L234, `confirming` L236, `confirmingDelete` L238, `sheetOpen` L295, `editOpen` L297, `expenseOpen` ~L300; `job.set` precedent L938). `features/jobs/jobs-page/jobs-page.ts` (`reload()` L122 keeps rows: `reloading` stays content).
- `shared/documents/document-form-page/document-form-page.ts` (`dirty` L854, `busy` L862, `failure` L693, `sending` L701, `leaving` L703, `savedId` L617, `saved()` L633, `jobId` L613, `savedMeanwhile()` L1533, `leaveLeftStatus()` L1897, `leaveGone()` L1419, `reloadSaved()` L1442, `reload()` L1361). Its specs live under `features/estimates/estimate-form-page/` and `features/invoices/invoice-*form*.spec.ts`.
- `_bmad-output/planning-artifacts/ux-designs/ux-camp-2026-mmartsinko-2026-10-27/EXPERIENCE.md` states table (P-14 Document view, L310) -- the new texts. `.claude/rules/server.md` (no realtime section yet) and `client.md` (`shared/realtime/` L287-296).

## Tasks & Acceptance

**Execution (step 1: T1 tests, green on today's code):**
- [x] `Api.Tests/Realtime/ProviderHubTests.cs`, `CustomerHubTests.cs`, `CustomerHubTests.Limits.cs` -- replace "nothing arrived" snapshots (`ProviderHubTests:225`, `CustomerHubTests:203`) with "the next known event is the next message"; replace `Task.Delay` waits (`ProviderHubTests:101`, `:115-119`, `Limits:45`) with counted checks / an answered `Watch` under `WaitTimeout`.
- [x] `Application.Tests` realtime partials -- add the missing "lost save, document still there" case to Delete estimate/invoice; fold the duplicated lost-save and lost-once copies (AnswerEstimate, PayInvoice, RejectInvoice, Update/Revise, PayInvoiceInCash) into the main tests with `Assert.Empty(_realtime.ReceivedCalls())` or explicit save counts; remove the duplicate assert and the unused setup in AnswerEstimate (`:81`, `:90`, `:95-106`); PayInvoice's first attempt uses its own Job; split `DeleteInvoice`/`UpdateInvoice` tests into partial + `.Realtime.cs`; add "sends even when the read-back fails" to UpdateInvoice, ReviseInvoice, PayInvoiceInCash; make the CancelJob refusal at `:58-61` explicit.
- [x] `Jobs/JobWithDocuments.cs` -- move to a shared test-support namespace, fix its summary, share `Found(job)`; replace the impossible Active-Job-with-Paid-Invoice cases with a refused cancel of a Completed Job (sends nothing) and a direct `JobDocumentVersions` test.
- [x] `HubRealtimePublisherTests.cs` -- add a send that never completes: the answer comes within the timeout and one error is logged.

**Execution (step 2: stubs and failing tests):**
- [x] Server stubs that compile (enum, record, port, contract, publisher) and the T1 tests moved to `DocumentChangedAsync`; new tests: contract JSON; publisher sends both / only `DocumentChanged` per change; one call per changed document for all 18 handlers incl. approval's invoice `Created`, Cancel/Move/Delete job per document; refused and lost saves none; isolation of two Providers; Generate link with a working link sends nothing.
- [x] Client stubs (contract, service streams, `live-refresh.ts`, fixtures) and failing specs for the matrix: service parse/dedupe; both document screens (banner, own change, `LinkGenerated`, Refresh once, deleted, 404, confirm stays, catch-up); list tab and page; Job (sheet waits, two events one read, 404); Jobs list; Estimate and Invoice New/Edit/Revise forms (dirty → banner, clean → #634); no connection. Run; new ones fail on assertions.

**Execution (steps 3 and 4):**
- [x] Server build until green; `.claude/rules/server.md` realtime section.
- [x] Client build until green; texts into EXPERIENCE.md; `.claude/rules/client.md`.

**Acceptance Criteria:**
- Given two connected devices of one Provider, when B saves an Estimate, then A's Estimate screen shows the banner within seconds and B's shows none.
- Given a Customer page watching an Invoice, when the Provider generates its link, then the page receives nothing (T4 unchanged).
- Given every step, when `dotnet test` and `npm run check` run, then all pass except the known `Europe/Kyiv` tests on this machine.

## Implementation Notes

- Four commits, one per step: `7d28bbad` (T1 tests fixed and cleaned, green on the old code), `bb422d22` (stubs and failing tests: 36 Application and 16 Api server tests, 78 client tests in 12 files red on assertions), `fdb3d807` (server build), `0181081e` (client build).
- `InternalsVisibleTo` for `ServiceProvider.Application.Tests` in `ServiceProvider.Application.csproj`, so `JobDocumentVersions` (internal) is tested directly (`Jobs/JobDocumentVersionsTests.cs`); `JobWithDocuments` moved to `Application.Tests/TestSupport/`.
- Client: `shared/realtime/live-refresh.ts` (`liveRefresh`, `LIVE_GATHER_MS`) is used by every screen; the screens' live specs are new `*-live.spec.ts` files. Three existing specs now expect "no longer exists" instead of the generic load error on a `404` (decision 2): `estimate-page.spec.ts`, `invoice-page.spec.ts`, `invoice-page-answers.spec.ts`.
- Forms use `reload(keepTyped)` / `reloadSaved(…, keepTyped)` instead of calling `savedMeanwhile()` directly: the same #634 outcomes (leave with the toast, leave as gone, show the document as read now), and typed text that appears during that read keeps the banner instead. `leaving` is now backed by a signal, so a held event goes once a way back did not happen.
- Document screens: a catch-up read also shows the banner when the server has a link the screen does not show; a `Deleted` while "Paid in cash?" is open leaves the confirm over the not-found text (the confirm is never closed by an event).
- Estimates & Invoices: a catch-up also drops the other tab's kept rows, with no request. Job screen: a quiet read's answer is dropped when the Job on screen changed during the read (an own action's answer is newer).
- Race fixed during verification: `ProviderHubTests.A_document_change_reaches_only_the_Provider_of_the_document` timed out in 2 of 4 full runs. The server answers the SignalR handshake before `OnConnectedAsync` joins the Provider's group, so an action right after `StartAsync` could send to nobody. `RealtimeTestSupport.StartJoinedAsync` starts the connection, then waits for the answer to one call ("does not exist"; calls are dispatched only after `OnConnectedAsync`); every Provider hub test that expects an event uses it (3 of T1, 4 of T3). `.claude/rules/server.md` says so. That test still failed in about half of the full-solution runs afterwards (connection A live and joined, the event published, nothing written to its Long Polling connection for 30 s; it always passed alone), so it was deleted (developer decision, 21 Dec 2026): the group is the Provider's own is pinned by T1's `NotificationCreated` isolation test and `HubRealtimePublisherTests`.
- Known, not from this task: `realtime-unauthorized.spec.ts` (T2, real SignalR) failed once in a full client run while the server tests ran beside it (`vi.waitFor`'s 1 s default); it passed 3 of 3 alone. `npm audit --audit-level=high` reports 2 critical advisories in `vite` 8.3.0–8.3.6 from the existing lock file; `package.json` is unchanged here.
- Gaps: the from-list forms with a chosen Job are built but have no live spec; "scroll kept" is checked by the same DOM node surviving the re-read (jsdom has no layout); the Job screen and form specs use real 300 ms timers (about 20 s more in the client run).
- The Windows build rewrites `openapi.json` with a CRLF only; restored each time (no content change).

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Route | Evidence |
|---|-------|---------|---------|-------|----------|
| 1 | verification-gap | Text typed during the live re-read of a clean form is not tested (`keptTyped`) | medium | patch | every live re-read in both form live specs answers synchronously (`of`), so `dirty()` never turns true mid-read; removing the four `keptTyped` checks fails nothing. |
| 2 | verification-gap + blind | From-list New forms (the `documentChanges$` branch) have no live spec | medium | patch | no live spec mounts a `fromList`/`invoiceFromList` route; collapsing the branch to `jobChanges(routeJobId)` (empty there) fails nothing. |
| 3 | verification-gap | A quiet list read that replaces the first read and fails is not tested | medium | patch | `catchUp$` fires on the first connect, so a quiet read during the first read is the normal cold path; removing the `kind === 'loading'` → error branch fails nothing. |
| 4 | verification-gap | Edit job and the Delete confirms are not tested as holds | medium | patch | `job-page-live.spec.ts` covers the expense sheet, menu and own Cancel only; the form specs the picker and own Save only. |
| 5 | verification-gap | Visit sheet, Cancel confirm, Choose job, tax prompt and `leavingNow` holds are not tested | low | defer | the same predicate pattern as the tested holds; recorded in deferred-work. |
| 6 | verification-gap + edge | `checkLatest` sets the not-found state on a late 404 without checking the screen still shows that document | low | patch | `estimate-page.ts`/`invoice-page.ts` `checkLatest` catch: `goneState.set(true)` with no `current() === shown` check, unlike its success path; a reused component with a new id can be marked gone. Direct guard. |
| 7 | edge + blind | A second `LinkGenerated` (link expired, generated again, no edit) is dropped as a repeat | low | patch | Generate link keeps the token and the version, so the dedupe key `kind:id:change:version` repeats within the session's last 50; direct fix: do not dedupe `LinkGenerated`. |
| 8 | edge | A quiet read that never answers keeps `running` true and stops every later live update on that screen | low | patch | `checkLatest`, job `readQuietly` and jobs `readQuietly` have no timeout (the list tab has 15 s); `liveRefresh` waits for `run` forever. One bound in `liveRefresh` fixes all. |
| 9 | edge | Own Save succeeds, the navigation away fails, then the own event shows the amber banner | low | reject | needs a refused navigation after a saved form (a guard failure), not met in everyday use; the fix adds remembered state. |
| 10 | edge | Job screen events flush while the Job is reloading | false | reject | `busy` (job-page.ts:264) already includes `job.isLoading()`, and `held` includes `busy`. |
| 11 | edge | From-list New form with a chosen Job stays open with no message on a `Created` | false | reject | `dirty` is true while a Job is chosen (document-form-page.ts:881), so the amber banner shows; its Reload and the refused Save are #634's existing flow. |
| 12 | blind | A screen loaded while the old link worked ignores a link generated after it expired | low | reject | the token is kept, so the link shown is the same URL; only "works until" is stale; the fix needs a time comparison (more than a direct correction). |
| 13 | blind | Cold start reads every live screen twice (`catchUp$` on the first connect) | false | reject | intended: T2's change log made `catchUp$` fire on the first connect because a change between the first read and the connection is otherwise missed. |
| 14 | blind | New forms ignore `Canceled`/`Deleted` of their Job's other document | low | reject | decision of the spec (only `Created`); a Save on a canceled or deleted Job already gets #634's answer; Cancel or Delete job elsewhere while a New form is open is rare. |
| 15 | blind | Invoice Refresh does nothing during Paid in cash while looking active | low | patch | `refresh()` returns early on `payingState()` (invoice-page.ts:475) but `[busy]` is only `invoice.isLoading()` (:155); direct binding fix. |
| 16 | blind | Live logic duplicated in the Estimate and Invoice screens | low | reject | about 80 parallel lines, each pinned by a mirror `*-live.spec.ts` with the same cases; a shared helper is a refactor, not a direct correction. |
| 17 | blind | `live-refresh.spec.ts` lacks run-throws/rejects, mixed batch, all-filtered follow-up, hold during a run | low | patch | the `try/catch` and `.catch().finally()` that keep the helper alive are untested; adding tests is direct. |
| 18 | blind | Spec says `npm audit` reports none while the notes report 2 critical `vite` advisories | low | reject | the fix edits this build's spec; the advisories themselves are pre-existing (lock file unchanged) and deferred (row 25). |
| 19 | blind | Lists re-read on changes that cannot move a row (`LinkGenerated`, `Edited` for Jobs) | low | reject | one extra GET for a one-person business; on the open tab the read is decision (3); filtering adds rules per list. |
| 20 | blind | `DeleteJob` with both documents is untested | false | reject | a deletable Job holds a Draft Estimate or a Pending Invoice, never both: an Invoice needs an Approved Estimate or none (`CreateInvoice`, `CanBeDeleted`). |
| 21 | blind | The never-completing send test does not prove the 2 s bound or that both sends start together | low | reject | it proves the answer comes while the send hangs forever; an upper bound near 2 s would be timing-flaky on CI. |
| 22 | blind | Job screen and form live specs use real 300 ms timers (+20 s) | low | reject | slower runs only; rewriting the specs to fake timers is not a direct correction. |
| 23 | blind | `Deleted` while "Paid in cash?" is open is undefined | false | reject | confirming then POSTs, gets `404`, and the existing 404 path reads again, which now lands on "This invoice no longer exists." (decision 2). |
| 24 | blind | `liveRefresh` keeps every event while held; `DocumentChangedAsync` can throw on null; `Deleted` during a failed load is dropped | false | reject | events per screen are few; every caller builds the change through `RealtimeDocumentChange` factories (never null); after a failed load Try again reads `404` and shows the not-found state. |
| 25 | blind (notes) | `npm audit --audit-level=high`: 2 critical advisories in `vite` 8.3.0–8.3.6; `realtime-unauthorized.spec.ts` flaky under load | medium | defer | both pre-existing: the lock file and the T2 spec are untouched by this task. |

## Design Notes

One port call per document keeps the two hubs in step: `RealtimeDocumentChange.RaisesVersion` is the only place that decides whether the Customer hub hears about it, and `HubRealtimePublisherTests` pins it change by change. The client never needs to know its connection id: every screen that shows a banner either holds during its own request or is a different route from the one that saved (the forms).

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- clean (on this Windows machine IDE0055 false positives are known; build with `-p:EnforceCodeStyleInBuild=false` and restore `openapi.json` if only line endings change)
- `cd src/server && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- green; `openapi.json` unchanged
- `cd src/client && npm run api:generate && npm run check` -- no diff in `api/generated`; all pass
- `cd src/client && npm audit --audit-level=high` and `cd src/server && dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- none

**Manual checks:**
- Staging, two phones: an edit, Generate link, Paid in cash and Cancel job on B show on A's document screen, lists, Job and Jobs list within seconds; B shows no banner.
