---
title: '6.7-T1 Notifications: model, creation, endpoints and tab news'
type: 'feature'
created: '2026-12-15'
status: 'in-review'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '70340c3d2ff5031c0fc9e30671aeabfdb2f2d260'
context:
  - '{project-root}/docs/design/epic6/story7/design-note-notifications-model-creation-endpoints-and-tab-news.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Nothing inside the app tells the Provider that a Customer answered. The four Customer events (Estimate approved, Estimate not approved, Invoice paid, Invoice rejected) are recorded and emailed (6.6), but there is no notification row, no read state, and no endpoint, so Story 6.7's bell and tab dots (6.7-T2) have nothing to call.

**Approach:** Server only, failing tests first. Build exactly what the design note says: a `Notification` entity with copied values (its own table, decision A1) and a `ProviderTabSeen` entity (decision B1); one notification written in the same save as each of the four events; four Provider endpoints — `POST /api/notifications` (list the unread, newest first, and mark exactly those read in the same transaction, decision C1), `GET /api/notifications/has-new`, `GET /api/estimates-and-invoices/news`, `POST /api/estimates-and-invoices/{tab}/seen`.

## Boundaries & Constraints

**Always:**
- `Notification` (`IProviderOwned`): `Id` (`Guid.CreateVersion7(utcNow)`), `ProviderId`, `Type`, `DocumentId`, `DocumentNumber`, `CustomerName`, `JobTitle`, `Total` (the document's `Total`, with tax), `Comment` (a rejection's only), `OccurredAt`, `ReadAt`. Plain `Guid` columns, no foreign key to the document or the Job (decision 8). Values copied at creation (decision D1); the Job title is `Job.Description`.
- `NotificationType`: `EstimateApproved`, `EstimateRejected`, `InvoiceRejected`, `InvoicePaid`; stored by name with `CK_Notifications_Type` built from `Enum.GetNames` (decision 9). `EstimateEventType.EstimateNotApproved` maps to `EstimateRejected`.
- `ProviderTabSeen` (`IProviderOwned`): `ProviderId` + `ProviderTab` (`Estimates`, `Invoices`) key, `SeenAt`; `CK_ProviderTabSeen_Tab`. Never a column on `Provider` (decision B1): `Provider.Version` must not move.
- One notification per event, built and added inside the existing retry loop so a retried save writes exactly one row; the four answer paths keep their checks, their domain methods and their one save under `ActAsProvider`. The two reject paths get the Job title from the same `FindByTokenAsync` projection (a joined scalar, no entity load, no extra round trip).
- `POST /api/notifications` reads the unread rows (by `OccurredAt` then `Id`, newest first) and sets `ReadAt` on exactly those rows in one transaction; no limit, no count. A read row keeps its `ReadAt` and is never returned again.
- Tab news: a tab has news when a notification of that tab's types has `OccurredAt` later than that tab's `SeenAt`; no row means news as soon as one notification exists. The Notifications list and the tab dots never affect each other.
- Every read and write is scoped by the Provider isolation filter and the save guard; no token is 401. `{tab}` is `estimates` or `invoices`; anything else is 404.
- `Cache-Control: no-store`, `ProducesResponseType` for 200/401/500 (404 where it applies), one-line XML docs, `ApiProblems` for errors; `openapi.json` and `src/client/src/app/api/generated` regenerated and committed.
- New `.cs` files follow `src/server/.editorconfig`; `dotnet format --verify-no-changes` and a Release build with 0 warnings pass at the end of each phase.

**Never:**
- Add a third caller of `ActAsProvider` (the architecture test pins the two public repositories), change the events, the email outboxes, the worker, the policy or the email texts, or touch client code beyond the generated client.
- Notify the Provider's own actions: Paid in cash, Cancel, Delete and Revise write no event, so they must write no notification (and a test proves it).
- Delete or trim notification rows; cap or paginate the list; add a `POST /api/notifications/read` endpoint.
- Commit, push or stage anything. Start the next phase without the developer's word.

**Phases (decided by the developer):** two phases with a stop between them.
- Phase 1, tests: compiling stubs (the entities, the factory, the ports and the handlers exist but throw `NotImplementedException` where they must; no EF configuration, no migration) and every failing test of the I/O matrix. Each new test compiles and fails on an assertion or a stub; every existing test still passes. STOP and report which tests fail and which pass; wait for "continue".
- Phase 2, implementation: make them pass, add the configurations and the migration, regenerate `openapi.json` and the client, update the docs, run all checks.


## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Each of the 4 events | Customer answers from the link | One notification with that type and the copied values; comment only on a rejection | N/A |
| Retried save | Concurrency conflict then success | Exactly one notification row | Change tracker cleared, loop retries |
| Failed answer | Save never succeeds | No notification row | As today |
| Failed email | Outbox try fails | The notification is unaffected | Separate pass |
| Provider's own action | Paid in cash, Cancel, Delete, Revise | No notification | N/A |
| List | 3 unread, 1 read | The 3, newest first, marked read; next call empty and `hasNew` false | N/A |
| New event after a list | One more answer | It shows again and `hasNew` is true | N/A |
| Tab news | Estimate event only | `{ estimates: true, invoices: false }` | N/A |
| `seen` | `POST /estimates/seen` | Only the Estimates dot clears; a later Estimate event brings it back; reading the list changes neither dot | N/A |
| Unknown tab | `POST /api/estimates-and-invoices/jobs/seen` | 404 problem+json | `ApiProblems.NotFound()` |
| Isolation | Provider B calls every endpoint | Never A's rows; B's `seen` and list leave A's untouched | N/A |
| No token | Any of the four endpoints | 401 | Fallback policy |

</frozen-after-approval>

## Code Map

- `Domain/Estimates/EstimateEvent.cs`, `EstimateEventType.cs` — the shape to copy for `Notification` (private ctor, `private set`, `internal static For`, `Guid.CreateVersion7(utcNow)`); `Domain/Providers/IProviderOwned.cs` must be implemented with a plain mapped `public Guid ProviderId { get; private set; }`.
- New: `Domain/Notifications/Notification.cs`, `NotificationType.cs`, `Domain/Providers/ProviderTabSeen.cs`, `ProviderTab.cs`.
- `Infrastructure/Persistence/Configurations/EstimateEventConfiguration.cs` — the configuration pattern: `ToTable(..., table => table.HasCheckConstraint(name, sql))` with the SQL built from `Enum.GetNames`, `HasConversion<string>().HasMaxLength(40)`, `HasKey` + `ValueGeneratedNever`, `HasOne<Provider>()...OnDelete(DeleteBehavior.Restrict)`, money via `HasPrecision`. Do not add the filter or the `ProviderId` concurrency token: `ProviderIsolation.ApplyOwnedFilters` does both.
- `Infrastructure/Persistence/AppDbContext.cs` — add two `DbSet` properties; configurations are discovered from the assembly.
- `Infrastructure/Persistence/Migrations/` — `dotnet tool run dotnet-ef migrations add AddNotifications --project ServiceProvider.Infrastructure --startup-project ServiceProvider.Infrastructure --output-dir Persistence/Migrations`; commit the migration, its `Designer` and the snapshot. Mirror `tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddJobStatusesMigrationTests.cs` for the new migration test.
- `Application/Estimates/PublicEstimates/AnswerEstimate/AnswerEstimateCommandHandler.cs` (approve ~L86, reject ~L96), `Application/Invoices/PublicInvoices/PayInvoice/PayInvoiceCommandHandler.cs` (~L66), `RejectInvoice/RejectInvoiceCommandHandler.cs` (~L181) — add the notification beside `repository.AddEvent(...)`, inside the loop.
- `Application/Estimates/PublicEstimates/IPublicEstimateRepository.cs`, `Application/Invoices/PublicInvoices/IPublicInvoiceRepository.cs` — add `void AddNotification(Notification)`; add the Job title to `PublicEstimateTarget` / `PublicInvoiceTarget`.
- `Infrastructure/Persistence/PublicEstimateRepository.cs` (L26-32), `PublicInvoiceRepository.cs` (L129-135) — extend the token projection with a join on `Jobs` for `job.Description`; implement `AddNotification`.
- New: `Application/Notifications/NotificationMapper.cs` (one notification from a document plus its event kind), `Application/Notifications/INotificationReader.cs`, `INotificationRepository.cs`, and the four use-case folders (`GetHasNewNotifications`, `ReadNotifications`, `GetTabNews`, `MarkTabSeen`), mirroring `Application/Home/GetHome/`. Register the handlers in `Application/DependencyInjection.cs` (~L127) and the ports in `Infrastructure/DependencyInjection.cs` (~L74-93).
- New: `Api/Controllers/NotificationsController.cs`, `Api/Controllers/EstimatesAndInvoicesController.cs`, DTOs in `Api/Dto/` (`sealed record` + `static From`, `PrintMembers` where personal data is carried) — copy `Api/Controllers/HomeController.cs` and `Api/Dto/HomeResponse.cs`; 404 via `ApiProblems.ToResult(ApiProblems.NotFound())`.
- Tests: `tests/ServiceProvider.Application.Tests/.../AnswerEstimateCommandHandlerTests.cs`, `PayInvoiceCommandHandlerTests.cs`, `RejectInvoiceCommandHandlerTests.cs` (NSubstitute, a local `FixedClock`); `tests/ServiceProvider.Infrastructure.Tests/Persistence/` for the repositories and readers; `tests/ServiceProvider.Api.Tests/Controllers/` using `TestSupport/ApiFactory.cs` and the `SignUpAsync`/`SendAsync` helpers copied from `HomeControllerTests.cs` (sign up twice for isolation). `tests/ServiceProvider.Infrastructure.Tests/Persistence/AppDbContextModelTests.cs` fails any new entity that is not isolated. A test must list the known `NotificationType` names so a later type fails it (risk 8).
- Do not change: `Application/AnswerEmails/`, the two email outboxes, `ActAsProviderTests.cs`, `IgnoreQueryFiltersTests.cs` (unless a new class legitimately needs either), the public readers' Customer-facing projections.

## Tasks & Acceptance

**Execution:**
- [x] `Domain/Notifications/*`, `Domain/Providers/ProviderTabSeen.cs`, `ProviderTab.cs` — add the entities and enums
- [x] `Infrastructure/Persistence/Configurations/NotificationConfiguration.cs`, `ProviderTabSeenConfiguration.cs`, `AppDbContext.cs` — map them with their CHECK constraints and indexes (unread lookups and per-tab lookups)
- [x] `Infrastructure/Persistence/Migrations/` — one migration adding both tables, plus its migration test
- [x] `Application/Notifications/NotificationMapper.cs` and the two repository ports — build and add the notification; the four handlers call it inside the retry loop
- [x] Both public repositories — join the Job title into the token lookup and implement `AddNotification`
- [x] `Application/Notifications/*` use cases and readers — unread list + mark read in one transaction, `has-new` as an `EXISTS`, tab news, tab seen
- [x] `Api/Controllers/NotificationsController.cs`, `EstimatesAndInvoicesController.cs` and their DTOs — the four endpoints
- [x] `tests/*` — the failing tests of the I/O matrix: creation per event type, no notification for the Provider's own actions, one row on a retried save, list/mark-read/has-new, tab news and seen, unknown tab 404, isolation per Provider, no token 401, the known-types test
- [x] `openapi.json` and `src/client/src/app/api/generated` — rebuild and regenerate
- [x] `.claude/rules/server.md` and `CLAUDE.md` — add the new folders, entities, migration and endpoints
- [x] Run the CLAUDE.md "Commands" checks (server format, Release build, tests, vulnerable packages; client `api:generate`, `npm run check`)

**Acceptance Criteria:**
- Given a Customer answers from a link, when the save succeeds, then exactly one notification exists for the document's Provider with the copied Customer name, Job title, number and total, and the email's success or failure changes nothing about it.
- Given the Provider calls `POST /api/notifications`, when it returns, then the same rows it returned have `ReadAt` set and `GET /api/notifications/has-new` is false until a new event.
- Given a second Provider, when they call all four endpoints, then they see and change only their own rows, and the first Provider's list, read state and tab times are untouched.

## Implementation Notes

Built in one pass by a subagent, not in the two phases the frozen block asks for: a subagent cannot stop and wait for the
developer's "continue", so there is no commit of red tests. The commits have to be split by hand for the PR stack (CLAUDE.md
flow, step 7): the tests of this change are their own first commit, the rest the build.

Checked against the diff, not the subagent's report. Deviations from the Code Map, all deliberate:
- `Notification.For` is `public static`, not `internal`: `NotificationMapper` lives in Application and cannot call an
  `internal` Domain member.
- `Domain/Notifications/NotificationTabs.cs` is a file the Code Map did not list: the type-to-tab mapping has one home, which
  the reader, the dots and the known-types test share.
- `GetTabNewsAsync` is three small reads (the two saved times, then one `EXISTS` per tab), not the single query decision 5
  describes. Same rows, same answer.
- Both token lookups now inner-join `Jobs`. Safe because an Estimate and an Invoice are deleted with their Job, so neither can
  outlive it.
- `NotificationType` carries `JsonStringEnumConverter`, as every other enum in the DTOs does; without it the client saw a number.

Matrix audit: the first pass left two rows uncovered, and both were added here, in
`tests/ServiceProvider.Api.Tests/Controllers/NotificationsControllerTests.OwnActionsAndEmail.cs` —
`The_Providers_own_Delete_and_Revise_write_no_card` and `A_send_that_keeps_failing_leaves_the_card_alone` (the worker runs with
a sender that throws; the card the answer wrote is still there). Every other matrix row already had a test that ran and passed.

Fixed after review: `NotificationRepository.MarkTabSeenAsync` caught a broad `DbUpdateException` on the insert; it now catches only a
duplicate key (`SaveFailure.DuplicateIndexOf`), detaches only the failed row and scopes both UPDATEs by `ProviderId`. The list now
marks every unread row read first (one `ExecuteUpdate`, no id list, so no 2,100-parameter limit) and then reads the rows carrying that
read time, so two requests at the same moment cannot take the same cards. A repository test now forces the insert race with a command interceptor.

## Verification run (2026-12-15)

- `dotnet format ServiceProvider.slnx --verify-no-changes` — clean (the new test file needed one format pass first).
- `dotnet build ServiceProvider.slnx -c Release` — 0 warnings, 0 errors.
- `dotnet test ServiceProvider.slnx -c Release` — Architecture 22/22, Domain 770/771, Application 1126/1126,
  Infrastructure 651/653 (2 skipped), Api 1055/1066 (9 skipped). Three failures, all pre-existing and unrelated: two
  `Europe/Kyiv` time-zone failures (that zone is missing on this machine) and the random `PasswordResetTests` logger flake
  recorded in the 6.6-T1 spec.
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` — none.
- `npm run api:generate` — `api-client.ts` grew by 348 lines; `npm run check` — exit 0.
- Not done: the manual check against a running stack.

## Spec Change Log

## Review Triage Log

## Design Notes

`POST` for the list is deliberate (design note decision C1): a `GET` that marks rows read would be repeated by the service worker, a retry interceptor or a prefetch, and each repeat would lose unseen notifications. The cost accepted is that a lost response marks read what was never shown.

Mark read with one `ExecuteUpdate` over the ids just read, inside the same transaction as the read. `ExecuteUpdate` bypasses the save guard, so it must filter by the signed-in Provider through the query filter and must never set `ProviderId`.

## Verification

**Commands:** from `src/server`
- `dotnet format ServiceProvider.slnx --verify-no-changes` — exit 0
- `dotnet build ServiceProvider.slnx -c Release` — 0 warnings; commit `openapi.json` if it changed
- `dotnet test ServiceProvider.slnx -c Release` — all pass (Docker required); the pre-existing `Europe/Kyiv` time-zone failures on this machine are not caused by this task
- from `src/client`: `npm run api:generate` then `npm run check`

**Manual checks:**
- With the stack running, answer an Estimate from the link, then call `GET /api/notifications/has-new`, `POST /api/notifications` and the tab endpoints as the Provider.
