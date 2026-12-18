---
title: '4.10-T1 Email to the Provider when the Customer answers (server)'
type: 'feature'
created: '2026-12-07'
status: 'done'
baseline_commit: 'e0f5780933f0cab25cb66d36954a83ef8d2dff31'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story10/design-note-email-to-the-provider-when-the-customer-answers.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Customer's answers are recorded as `EstimateEvents` (4.8-T1), but the Provider isn't told (issue #414).

**Approach:** Follow the approved design note. A polling `BackgroundService` claims due events with a lease, sends one email per event to the owner's account email through `IEmailSender`, and marks it sent, due again (30 s, then 2 min) or given up after 3 tries. The failing tests and stubs are committed (e0f57809): make them pass without weakening any.

## Boundaries & Constraints

**Always:**
- Email (`EstimateAnswerEmail.Create(data)`, to `data.To`): approved subject `{name} approved estimate {number}`, rejected `{name} rejected estimate {number}` (line breaks in the name → spaces in the subject only). Plain text: `{name} {approved|rejected} estimate {number} for {job} on {MM/dd/yyyy}.`, `Total: {money}.`, rejected also `Comment: "{comment}"` (straight quotes since BUG-031; was curly); parts joined by `\r\n\r\n`, comment breaks (`\r\n`, `\n`, `\r`) → `\r\n`. HTML: one `<p>` per part, no separators; every value `WebUtility.HtmlEncode`d, then comment breaks → `<br>`. No link, `href`, URL or button. Money `"$" + ToString("#,##0.00", InvariantCulture)`; date invariant.
- Values: day and comment from the event; number, `CustomerName`, `Total` from the Estimate; Job title = `Job.Description`; `To` = `AspNetUsers.Email` via `Provider.UserId`. Every join matches the event's `ProviderId`.
- Columns (shadow, on `EstimateEvents`): `EmailAttempts int NOT NULL DEFAULT 0`, `EmailDueAt`, `EmailSentAt`, `EmailFailedAt` (`datetimeoffset NULL`); filtered index `IX_EstimateEvents_EmailDue (EmailDueAt, OccurredAt) WHERE EmailSentAt IS NULL AND EmailFailedAt IS NULL`. Migration `AddEstimateEventEmail`; existing rows stay due.
- Claim: one statement, `UPDLOCK, READPAST, ROWLOCK`, `TOP (BatchSize)` by `OccurredAt`, where unsent, not given up, `EmailAttempts < MaxTries`, `EmailDueAt IS NULL OR <= now`; sets `EmailAttempts + 1`, `EmailDueAt = now + Lease`; returns `(Id, EmailAttempts)`. Marks: one statement each, `WHERE Id = @id AND EmailAttempts = @attempt AND EmailSentAt IS NULL AND EmailFailedAt IS NULL`; only the email columns.
- Handler: claim with the stopping token; per event, stop before the next one when stopping; send on its own `SendTimeout` token (not linked to stopping), mark with `CancellationToken.None`. Sent → `MarkSent(now)`; failure (any exception except an `OperationCanceledException` from stopping) on try < 3 → `MarkRetry(now + WaitAfter(try))`; try 3 → `MarkFailed(now)` + error log. Gone (`FindAsync` null) → skip. Logs: `[LoggerMessage]` with event id, Estimate id, try and `EmailSendFailure` or exception type name only; event names as in the handler stub.
- Worker: does nothing when `Enabled` is false; otherwise a pass at once, then every `PollInterval` (`PeriodicTimer` on `TimeProvider`), each in a new scope; a pass that throws → log the type only (`PassFailedEventName`), keep going.
- DI: options bound from `EstimateAnswerEmail` (validate `PollInterval > 0`); handler scoped (`AddApplication`); outbox scoped; worker only when not build-time document generation.
- `IgnoreQueryFilters` only in the four types the architecture test lists; `ActAsProvider` unchanged.

**Never:** No email to the Customer, bounce handling, in-app notification, or any other reader of the events. No change to the API contract, `openapi.json` content or the client. No Domain change. No commits.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Approve | event due | one email to the account email; `EmailSentAt` set | N/A |
| Two fails then OK | sender throws ×2 | tries at 0, +30 s, +2 min 30 s; one email; attempts 3 | warning per failure |
| Three fails | sender always throws | `EmailFailedAt` set, never claimed again | error "gave up", ids only |
| Crash after claim | lease not marked | claimed again after 2 min, sent | N/A |
| Two workers | concurrent claims | disjoint sets | READPAST |
| Stale mark | try 1 mark after re-claim (try 2) | no change | N/A |
| Event gone | Estimate deleted | nothing sent or marked | N/A |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Application/Email/EstimateAnswerEmail.cs`, `Estimates/AnswerEmails/*` -- stubs to fill (`Create`, `FormatMoney`, `WaitAfter`, `HandleAsync`, `EstimateAnswerEmailData.ToString` → ids only). Pattern: `PasswordResetEmail.cs`; logging pattern: `Infrastructure/Email/PasswordResetEmailWorker.cs`.
- `ServiceProvider.Application/DependencyInjection.cs` -- `AddScoped<SendEstimateAnswerEmailsHandler>()`.
- `ServiceProvider.Infrastructure/Persistence/EstimateAnswerEmailOutbox.cs` -- stub; claim and marks via `Database.SqlQuery<T>(FormattableString)` / `ExecuteSqlAsync`; read via LINQ join with `IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])` (as `PublicEstimateReader`), `Users` unfiltered; shadow columns via `EF.Property`.
- `ServiceProvider.Infrastructure/Persistence/Configurations/EstimateEventConfiguration.cs` -- add shadow properties, default 0, filtered index; update `EstimateEvent.cs` summary only ("read by the email of 4.10").
- `ServiceProvider.Infrastructure/Email/EstimateAnswerEmailWorker.cs`, `EstimateAnswerEmailOptions.cs` -- stubs to fill.
- `ServiceProvider.Infrastructure/DependencyInjection.cs` `AddEmail` -- options, `IEstimateAnswerEmailOutbox`, `AddHostedService<EstimateAnswerEmailWorker>()` inside the existing `!IsBuildTimeDocumentGeneration` block.
- Migration: `dotnet tool run dotnet-ef migrations add AddEstimateEventEmail ...` (server rules); snapshot updates.
- Tests already written: `Application.Tests/Email/EstimateAnswerEmailTests.cs`, `.../AnswerEmails/SendEstimateAnswerEmailsHandlerTests.cs`, `Infrastructure.Tests/Persistence/EstimateAnswerEmailOutboxTests.cs` (own database), `.../Migrations/AddEstimateEventEmailMigrationTests.cs`, `Infrastructure.Tests/Email/EstimateAnswerEmailWorkerTests.cs`, `Api.Tests/Controllers/PublicEstimatesControllerTests.Email.cs` (ApiFactory turns the worker off by default), `ArchitectureTests/IgnoreQueryFiltersTests.cs`.
- Possibly affected existing tests: `AppDbContextModelTests` (model shape), Api tests with a real database (worker off by default).

## Tasks & Acceptance

**Execution:**
- [x] `ServiceProvider.Application/Email/EstimateAnswerEmail.cs` -- build both parts and the subject as above -- card text.
- [x] `ServiceProvider.Application/Estimates/AnswerEmails/*` -- `WaitAfter`, `ToString`, `HandleAsync` with logs -- delivery rules.
- [x] `ServiceProvider.Infrastructure/Persistence/Configurations/EstimateEventConfiguration.cs` + migration -- state columns and index.
- [x] `ServiceProvider.Infrastructure/Persistence/EstimateAnswerEmailOutbox.cs` -- claim, read, marks -- at most once.
- [x] `ServiceProvider.Infrastructure/Email/EstimateAnswerEmailWorker.cs` -- poll loop -- restarts and failures.
- [x] `DependencyInjection.cs` (Application, Infrastructure) -- registrations.
- [x] `.claude/rules/server.md` -- structure lines for the new files and the `IgnoreQueryFilters` callers.

**Acceptance Criteria:**
- Given the full test suite with Docker, when it runs, then every test of commit e0f57809 passes unchanged in intent, and all earlier tests still pass.
- Given the local stack, when one Estimate is approved and another rejected from the link, then Mailpit shows both emails with the card's subjects and texts and no link, and the API log holds only ids.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap):

| # | Finding | Verdict | Evidence / route |
|---|---------|---------|------------------|
| 1 | Batch of 20 sent one by one can outlast the 2-min lease (20 × 20 s); another replica re-claims → duplicate | medium | Real when the provider hangs; patch: `BatchSize` 5 (5 × 20 s < 2 min) |
| 2 | Send timeout (20 s) untested | medium | No test reaches `SendTimeout`; patch: handler test with a firing timer |
| 3 | Shutdown cancellation (not a failed try) untested | medium | Removing `IsStopping` passes every test; patch: handler test |
| 4 | `FindAsync` joins on the event's Provider untested | medium | Seeds always consistent; patch: outbox test with a mismatched Provider (filed `defer`, cheap and pins isolation) |
| 5 | `WaitAfter` throws if `MaxTries` is raised | low | Direct correction; patch: 2 min for every try ≥ 2 |
| 6 | BOM added to `AddEstimateAnswerMigrationTests.cs` line 1 | low | Noise; patch: revert |
| 7 | Last-try claim left unfinished (crash, stop break, pass error) never marked failed or logged; a stop also uses up tries of unprocessed claims | low | Crash case accepted in Design Note decision 2; stop case needs several events in one pass plus earlier failures; fix needs a sweep or a release method → deferred (developer's rule: defer the rest) |
| 8 | Marks ignore the row count; "sent" logged after a stale mark | low | Only after a lost lease; fix changes the port → rejected |
| 9 | `FindAsync` null for a user without email is silent | low | Sign-up always sets the account email; the other null case is a cascade-deleted event → rejected |
| 10 | One event's database error ends the pass | low | Others wait 2 min and are retried; tolerable → rejected |
| 11 | Subject keeps U+2028, U+0085, tabs | false | `EmailMessage` refuses only CR/LF; MimeKit and ACS encode non-ASCII headers, so no header break |
| 12 | `openapi.json` modified | false | `git diff` shows line endings only, no content change |
| 13 | "rejected" vs "Not approved" | false | Decided by the developer (BA's "Rejected", 4 Dec) |
| 14 | Old answers emailed after the migration | false | Design Note decision 3: intended (4.8-T1 not deployed) |
| 15 | At-most-once broken by a lost mark | false | Duplicate window accepted in Design Note decision 2 |
| 16 | Poll index lacks `EmailAttempts` | low | A few rows; rejected |
| 17 | Snapshot picked up the 4.8-T1 FK name | low | Same name as EF default, no schema change; noted for the PR |
| 18 | Options not documented for staging | low | Defaults fit staging; `Enabled` is test-only → rejected |
| 19 | `PollInterval` above `PeriodicTimer` max | low | Never configured; rejected |
| 20 | Unknown event type mailed as "rejected" | low | CHECK allows two types only; rejected |
| 21 | Approval comment dropped, untested | low | Approvals store no comment (Domain); rejected |
| 22 | `server.md` still calls `PublicEstimateReader` "the only reader that ignores the filter" | low | Agent-context file → fixed in the docs step of the task, not here |

Pass 2 (bmad-review: adversarial, edge-case, verification-gap):

| # | Finding | Verdict | Evidence / route |
|---|---------|---------|------------------|
| A1/E1 | `server.md` says "20 a pass" after `BatchSize` became 5 | low | Fixed in the docs step |
| A2 | Polling keeps the free-tier database awake | false | The API scales to zero over HTTP (`minReplicas: 0`), so polling stops with it; Design Note section 5 |
| A3 | Number, name and total come from the Estimate as saved, not from the answer | false | As the card says; an answered Estimate can't change until Reactivate |
| A4 | The stop budget comment is wrong | low | Patched: comment reworded |
| A5 | A claimed event that is gone is skipped silently | low | Patched: warning 2305 with ids only, tested |
| A6 | READPAST disjointness not proven | low | Two-workers test covers it; rejected |
| A7/E2 | Provider-mismatch test doesn't show the claim happened | medium | Patched: asserts `EmailAttempts` 1, not sent, not failed |
| A8 | Clock skew between replicas | low | One replica at most; database time not used by design; rejected |
| A9 | Any `OperationCanceledException` during a stop counts as stopping | medium | Patched: only one whose token is the stopping token |
| A10 | `EstimateEvent` still called append-only | low | Patched: summary and `server.md` say its fields never change |
| A11 | A large backlog drains 5 per 10 s | low | Only answers, a few a day; rejected |
| VG1–VG5 | Untested: mark token, oldest-first claim order, gone-event log, a batch inside the lease, stale `MarkRetry` | medium | Patched: one test each |

## Verification

**Commands:**
- `dotnet format ServiceProvider.slnx --verify-no-changes` (from `src/server`) -- no changes
- `dotnet build ServiceProvider.slnx -c Release` -- no warnings; `openapi.json` content unchanged
- `dotnet test ServiceProvider.slnx` -- all pass
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- none
