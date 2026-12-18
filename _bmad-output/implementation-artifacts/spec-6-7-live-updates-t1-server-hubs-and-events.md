---
title: 'Live updates T1. Server: the Provider and Customer hubs and publishing events'
type: 'feature'
created: '2026-12-18'
status: 'in-progress'
baseline_commit: '09da238e89daaa5a44131f329ee7a06ae895f248'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic6/story7/design-note-live-updates-server-hubs-and-events.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Open pages learn about a change only by polling every 60 s (the Provider's `has-new`, the Customer's `…/{token}/version`). Issue #668, Story 6.7.

**Approach:** Two SignalR hubs (`/hubs/provider`, `/hubs/customer`) that send a hint after a successful save: `NotificationCreated` to the Provider's group, `VersionChanged` to the watchers of one document. Handlers call an Application port `IRealtimePublisher` only after `Saved`. Server only; polling stays.

**Build order (developer's request):** part 1 — stubs (port, contract, hubs, publisher, handler parameters, mapping) that compile, plus every failing test; run the tests and report them red. Part 2 — the implementation until green. Last — the full build and checks. Nothing is committed until the developer says so.

## Boundaries & Constraints

**Always:**
- An event is a hint: ids and the version only. `NotificationCreated { notificationId, type, tab, documentId, jobId, occurredAt }` (type = `NotificationType` name, tab = `estimates`|`invoices`); `VersionChanged { version }` (`null` after a delete); `Watch` answers `{ watching }`.
- Publish once, after the save returned `Saved`, outside/after the retry loop; refused actions and lost saves publish nothing. Public handlers take the Provider from the saved document.
- The publisher never throws: the Api implementation catches, logs ids only, and the HTTP answer does not change.
- Provider hub: the existing JWT check (incl. the revoked session, BUG-025); `access_token` from the query only for paths under `/hubs/`; group `provider:{providerId}` from the token; `CloseOnAuthenticationExpiration`; no rate limit.
- Customer hub: anonymous; `RequireRateLimiting(PublicEstimateRateLimitSettings.PolicyName)` on the hub endpoint; at most 20 open connections per IP (in memory); closed if `Watch` is not called within 10 s; messages up to 1 KB; `Watch(kind, token)` once — same checks as the version endpoint; valid joins `doc:{kind}:{documentId}`, anything else or a second call answers `{ watching: false }` and closes. Limits are options so tests can lower them.
- `access_token=` value redacted in logs; `EnableDetailedErrors` off; no token in any log.

**Never:** new tables or migrations; changes to REST answers, polling, notifications or emails; a backplane or `maxReplicas` change; events for Generate link, Job edit, Create invoice from estimate or the Invoice made on approval; a token in a hub URL for the Customer.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Customer answer | approve/reject Estimate, pay/reject Invoice, saved | `NotificationCreated` to that Provider only; `VersionChanged` to the document's watchers | publisher failure logged, answer unchanged |
| Provider change | Update, Revise, Delete (Estimate, Invoice), Paid in cash | one `VersionChanged` with the saved version, `null` after delete | — |
| Job status | Cancel / Move to Active / Delete job | one `VersionChanged` per document whose version changed or was deleted (a Paid Invoice on cancel: none) | — |
| Refused / lost | not found, stale version, rule, validation, every retry lost | nothing sent | — |
| Provider hub auth | none, invalid, expired, revoked | 401, no connection | — |
| Watch | bad token, expired Draft link, Canceled, second call | `{ watching: false }`, connection closed | page keeps polling |
| Limits | 21st connection per IP; no `Watch` in 10 s; message > 1 KB; > 60 negotiates/min | closed / closed / closed / 429 | — |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Application/Notifications/NotificationMapper.cs`, `Domain/Notifications/{Notification,NotificationTabs}.cs` -- the saved notification and its tab.
- `Application/Estimates/PublicEstimates/AnswerEstimate/AnswerEstimateCommandHandler.cs`, `Invoices/PublicInvoices/{PayInvoice,RejectInvoice}/*Handler.cs` -- retry loops; publish after `Saved` with the kept notification.
- `Application/Estimates/{UpdateEstimate,ReviseEstimate,DeleteEstimate}`, `Invoices/{UpdateInvoice,ReviseInvoice,DeleteInvoice,PayInvoiceInCash}` -- Provider changes; delete's lost-race "Deleted" publishes nothing.
- `Application/Jobs/{CancelJob,MoveToActive,DeleteJob}`, `Jobs/JobChange.cs` -- `SaveAndReadBackAsync` gets an after-save callback; compare `job.Estimate/Invoice.Version` before and after.
- `Application/Estimates/PublicEstimates/PublicEstimateQueryHandler.cs` (+ Invoice twin), `PublicEstimateState` -- add the document `Id` to the state and a watch-target method reusing `CheckLink`.
- `Application/DependencyInjection.cs` -- handlers are scoped; the port is registered in Api.
- `Api/DependencyInjection.cs`, `Extensions/JwtAuthenticationExtensions.cs` (add `OnMessageReceived`), `Extensions/RateLimitingExtensions.cs`, `Logging/DocumentLinkTokenRedactor.cs` + `RedactingLoggerProvider.cs`.
- `tests/ServiceProvider.Api.Tests/TestSupport/ApiFactory.cs` (shared hosts, `RaisedRateLimits`), `RecordingLoggerProvider.cs`; helpers to copy from `Controllers/NotificationsControllerTests.cs`.
- Application tests that construct the handlers above (11 files) must get the new parameter.
- `infrastructure/modules/container-apps.bicep:297,366` -- `maxReplicas: 1`.

## Tasks & Acceptance

**Execution (part 1: stubs and failing tests):**
- [x] `Application/Realtime/IRealtimePublisher.cs`, `RealtimeDocumentKind.cs` -- port: `NotificationCreatedAsync(Notification, Guid jobId, ct)`, `VersionChangedAsync(kind, documentId, int? version, ct)`.
- [x] the 13 handlers -- take `IRealtimePublisher` (no call yet); fix the 11 Application test files to pass a substitute.
- [x] `Api/Realtime/{RealtimeContract.cs, ProviderHub.cs, CustomerHub.cs, HubRealtimePublisher.cs, CustomerHubOptions.cs, CustomerConnectionCounter.cs}` -- empty bodies; `AddRealtime`/`MapRealtime` registered and mapped.
- [x] `Directory.Packages.props`, `Api.Tests.csproj` -- `Microsoft.AspNetCore.SignalR.Client` 10.0.14.
- [x] Application tests per handler -- one call with the saved version on success; none on refused and lost saves.
- [x] `Api.Tests/Realtime/*` -- contract JSON; Provider hub auth (none, invalid, revoked) and isolation (two Providers); no limit on `/hubs/provider`; Watch true/false/second call; VersionChanged after a Provider change and an answer; limits (connections, timeout, size, rate limit); throwing hub context keeps 200; no tokens in logs; `access_token=` redaction.
- [x] Run the tests: the new ones fail, the old ones pass.

**Execution (part 2: implementation):**
- [x] Implement the hubs, publisher, JWT query token, limits, redaction, watch target and the publish calls; add `RealtimeCustomer` to `RaisedRateLimits` if a new policy appears; Bicep comment.

**Acceptance Criteria:**
- Given a connected Provider, when another Provider's Customer answers, then nothing reaches the first.
- Given a hub that throws on send, when a Customer approves, then the answer is the same 200 and one error is logged.
- Given a full connect, Watch and event, when the logs are read, then neither token appears.

## Implementation Notes

- Built in two parts at the developer's request: part 1 (stubs + failing tests: 20 Application, 29 Api red), part 2 (implementation, all green).
- `Microsoft.AspNetCore.SignalR.Client` is 10.0.16, matching the other ASP.NET Core packages in `Directory.Packages.props` (the 10.0.14 in this spec and in `.claude/rules/server.md` is stale).
- `PublicEstimateState`/`PublicInvoiceState` carry the document `Id`; `FindWatchTargetAsync` on both query handlers reuses the version route's checks.
- `JobChange.SaveAndReadBackAsync` takes an optional `afterSave`; `JobDocumentVersions` compares the Estimate's and Invoice's versions before and after Cancel / Move to Active.
- `CustomerHub` is internal; a refused `Watch` answers `{ watching: false }` and aborts 200 ms later (an immediate abort dropped the answer).
- `RequireRateLimiting` on the Customer hub counts every hub HTTP request (negotiate, the WebSocket upgrade, each Long Polling poll), not only negotiate.
- `ApiFactory.RaisedRateLimits` also raises `Realtime:Customer:MaxConnectionsPerIp` for the shared hosts (every TestServer connection has the IP "unknown").
- SignalR tests run over Long Polling (TestServer); the query `access_token` is checked with a raw negotiate request.
- The client's nginx proxies only `/api/`; `/hubs/` (with the WebSocket upgrade) must be added by the client task (T2/T4) before staging works.
- On this Windows machine, `dotnet format --verify-no-changes` and a `--no-incremental` build report IDE0055 (`\r\n`) in files this task did not touch, and the build rewrites `openapi.json` with a CRLF only; both are environment effects (also at the baseline), the file was reverted.
- Remaining failures are pre-existing: the two `Europe/Kyiv` tests (the time zone is missing on this Windows machine).

## Spec Change Log

## Review Triage Log

## Design Notes

Watch reuses the read's checks so the hub and `/version` cannot disagree. The connection counter is a singleton keyed by `RemoteIpAddress` (after forwarded headers); decrement only for a connection that was counted.

## Verification

**Commands:**
- `dotnet build ServiceProvider.slnx -c Release` -- no warnings; `openapi.json` unchanged
- `dotnet test ServiceProvider.slnx -c Release` -- all green (Docker running)
- `dotnet format ServiceProvider.slnx --verify-no-changes` -- clean
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- none
- `az bicep lint --file infrastructure/main.bicep` -- clean
