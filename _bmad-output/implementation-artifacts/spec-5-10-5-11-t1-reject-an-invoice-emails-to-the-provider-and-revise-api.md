---
title: '5.10/5.11-T1 Reject an Invoice from the link, emails to the Provider, and Revise (server)'
type: 'feature'
created: '2026-12-14'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '08d14e35ff2fcab1ac7ad2b167f648c6cccc5f7c'
context:
  - '{project-root}/docs/design/epic5/story10/design-note-reject-an-invoice-emails-to-the-provider-and-revise-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Customer cannot reject an Invoice from its link, the Provider cannot revise a Rejected one, and nobody emails the Provider when an Invoice is rejected or paid (`InvoicePaid` is recorded but nothing sends it). Stories 5.10 and 5.11 (issue #555) need these on the server; the Estimate's answer email (4.10-T1) is Estimate-only.

**Approach:** Build exactly what the design note says (sections 2 and 4, decisions 1 to 12), in **two phases with a stop between them**, as the developer asked:
- **Phase 1, tests:** the behaviour-preserving rename of the Estimate answer-email pieces to the shared `AnswerEmail…` names (design note 4.9 and 4.11, its own commit by the developer), then compiling stubs and the failing tests of the note's table 4.12. Stop and wait for the developer's word.
- **Phase 2, implementation:** only when the developer says to continue, make the tests pass: domain, two migrations, handlers, repositories, outboxes, worker, routes, docs, `openapi.json` and the regenerated client. The bmad-build review runs once, after phase 2 (not after phase 1).

## Boundaries & Constraints

**Always:**
- Follow the design note. Checks run in the note's order: Reject (token shape, find, Canceled 410, Paid or Rejected 409 `invoice.already_answered`, Pending needs a working link 404, stale `version` 409, comment last: `invoice.comment_required` or `invoice.comment_too_long` on `comment`); Revise (401, 404, stale 409, not Rejected 400 `invoice.not_revisable` on `id`, then Edit's item and tax checks).
- Phase 1 stubs compile and throw `NotImplementedException` (routes answer `501`). Every new test compiles and fails on an assertion or a stub, never on a compile error; tests already true today (for example 401 without a token) may pass. Every existing test still passes, and `HasPendingModelChanges` stays false: no EF configuration, no migration, no `DbSet` change in phase 1. The two migration test classes fail because their migrations do not exist yet.
- Phase 1 test updates the note requires: `AddInvoicePaymentMigrationTests` ignores the future `Email*` columns of `InvoiceEvents`; `IgnoreQueryFiltersTests` and the architecture test of `IPublicInvoiceReader` users list the renamed and new classes; `ErrorCodesTests` pins the three new codes; the config key in `ApiFactory` and the Estimate email test becomes `AnswerEmail`.
- Rename keeps the Estimate log names (event ids 2301–2303, 2305, 2306); only the worker's 2304 becomes `AnswerEmailPassFailed`. No published code is renamed.
- Reject and Revise follow the numbers and rules of the note (Provider's day, comment trimmed, ≤ 1,000 characters, 16 KB body, Revise keeps the comment and the token, link + 7 days, current tax; Reactivate clears the rejection, Cancel keeps it; CHECK `CK_Invoices_Rejection`; backfill marks old `InvoicePaid` events as sent).
- New `.cs` files follow `src/server/.editorconfig`; `dotnet format --verify-no-changes` and a Release build with 0 warnings pass at the end of each phase.

**Never:**
- Commit, push or stage anything (the developer commits the rename, the tests and the code separately).
- Write logic in phase 1 stubs, an EF configuration or a migration before phase 2, or texts in `error-messages.ts` before phase 2.
- Change an existing test's meaning; rename a published error code, log key other than 2304, or the `EstimateAnswerEmail` messages' text.
- Start phase 2 without the developer's explicit "continue", or run the review after phase 1.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Reject | Pending, working link, current `version`, comment `" Too  high \n"` | `200` Customer view, Rejected, `RejectedOn` = Provider's today, trimmed comment, `version` + 1, one `InvoiceRejected` event, Job still Active | N/A |
| Comment | blank / 1,000 / 1,001 chars / 16 KB body | `400 invoice.comment_required` / ok / `400 invoice.comment_too_long` (both on `comment`) | refusals 404, 410, 409 come first |
| Refused | unknown, deleted, expired; Canceled; Paid or Rejected; stale | `404 invoice.link_expired`; `410 invoice.canceled`; `409 invoice.already_answered` with the answer; `409 resource.changed_elsewhere` | nothing saved; two at once: one wins |
| Revise | Rejected, current `version`, items | `200`: Pending, new totals with current tax, same number and token, link + 7 days, `version` + 1, `rejectedOn` null, comment kept in storage, null in the answer | no retry on a lost save |
| Revise refused | Pending, Paid, Canceled; stale; bad items; other Provider; no token | `400 invoice.not_revisable` on `id`; stale `409` first; Edit's item errors; `404`; `401` | N/A |
| Cancel, Move to Active | Rejected → Cancel → Move to Active | Cancel keeps both; Move to Active: Pending, rejection cleared, link expired until Generate link | N/A |
| Email | Reject; Pay; paid in cash | one "{Customer} rejected invoice {number}" (escaped comment, no link); one "{Customer} paid invoice {number}, {$total}"; none for cash; sent to the account email | 3 tries then unsent; never twice; no PII in logs |

</frozen-after-approval>

## Code Map

- `Application/Estimates/AnswerEmails/*`, `Application/Email/EstimateAnswerEmail.cs`, `Infrastructure/Persistence/EstimateAnswerEmailOutbox.cs`, `Infrastructure/Email/EstimateAnswerEmail{Worker,Options}.cs`, both `DependencyInjection.cs` (Application line 127, Infrastructure lines 208–223) -- rename to `Application/AnswerEmails/` (`AnswerEmailPolicy`, `IAnswerEmailOutbox`, `ClaimedEstimateEvent`→shared claim record, `AnswerEmailToSend`, `SendAnswerEmailsHandler`, `AnswerEmailText`) with `EstimateAnswerEmail`/`InvoiceAnswerEmail` and the two outboxes per kind; the Estimate outbox returns the finished message; `AnswerEmailWorker`/`AnswerEmailOptions` (section `AnswerEmail`). Handler has no delegates today: logging is `LoggerMessage` with public const event names.
- Estimate tests to rename (names only): `Application.Tests/Estimates/AnswerEmails/SendEstimateAnswerEmailsHandlerTests`, `Email/EstimateAnswerEmailTests`, `Infrastructure.Tests/Email/EstimateAnswerEmailWorkerTests`, `Persistence/EstimateAnswerEmailOutboxTests`, `Api.Tests/Controllers/PublicEstimatesControllerTests.Email.cs`, `TestSupport/ApiFactory.cs` (line 82), `ArchitectureTests/IgnoreQueryFiltersTests`.
- `Domain/Invoices/Invoice.cs` (`Pay`, `Update`, `Cancel`, `Reactivate`, `GuardPending`), `InvoiceEvent.cs` (`For` has no comment parameter), `InvoiceEventType.cs`, `InvoiceRule.cs`; twins: `Estimate.Reject`, `Estimate.Revise`, `GuardRevisable`, `DocumentRules.CleanComment`. `RejectedOn` and `CustomerComment` already exist with private setters.
- `Application/Invoices/PublicInvoices/PayInvoice/*` (`CheckLink`, 3-try loop, `Forget`), `IPublicInvoiceRepository` (no change), `Application/Invoices/UpdateInvoice/*` (flow and inline `invoice.not_pending` mapping), `Application/Estimates/ReviseEstimate/*`, `EstimateCommentValidator` (Estimate-only codes), `InvoiceErrorCodes`, `InvoiceDetails`/`IInvoiceReader` (`InvoiceReader` lines ~55 and ~106 read `PaidOn`).
- `Api/Controllers/PublicInvoicesController.cs` (`pay`, 16 KB `PayRequestSizeLimit`, `OverSizeLimitFieldError` as on `RejectEstimateRequest`), `InvoicesController.cs` (`PUT`, `paid-in-cash`), `Dto/UpdateInvoiceRequest`, `InvoiceResponse`, `Errors/ErrorCodes.cs`, `ApiProblems.cs`; `src/client/src/app/api/error-messages.ts`, `api/generated/`.
- `Infrastructure/Persistence/Configurations/InvoiceConfiguration.cs`, `InvoiceEventConfiguration.cs` (type CHECK from the enum), `EstimateEventConfiguration.cs` (the four `Email*` shadow columns and `IX_EstimateEvents_EmailDue`: copy for `InvoiceEvents`), `PublicInvoiceRepository.cs` (no change), `Migrations/` (last: `20261211171626_AddInvoicePayment`).
- Test templates: Domain `InvoiceTests.Pay/Update/Status.cs`, `EstimateTests.Revise/Answer.cs`; Application `PayInvoiceCommandHandlerTests`, `ReviseEstimateCommandHandlerTests`, `AnswerEstimateCommandHandlerTests`, `EstimateCommentValidatorTests` (there is no Invoice update handler test); Infrastructure `PublicInvoiceRepositoryTests`, `AddInvoicePayment/AddEstimateEventEmailMigrationTests`, `EstimateAnswerEmailOutboxTests` (own database fixture), `DirectInvoiceTestData`; Api `PublicInvoicesControllerTests.Pay/PayRace.cs`, `PublicEstimatesControllerTests.Answers/Email.cs`, `JobsControllerTests.EstimateRevise/InvoiceEditDelete.cs`, `DocumentLinkTokenRedactionTests`, `ErrorCodesTests`.

## Tasks & Acceptance

**Execution (phase 1, tests):**
- [x] Rename the Estimate answer-email pieces and their tests as in the Code Map, with no behaviour change; build and run the existing tests -- own commit
- [x] Domain stubs: `InvoiceEventType.InvoiceRejected`, `InvoiceEvent.For` with a comment, `InvoiceRule.NotRevisable`, `Invoice.Reject`, `Invoice.Revise`, `GuardRevisable` (throw); Application stubs: three codes in `InvoiceErrorCodes` (real strings), comment validator, `RejectInvoice/` and `ReviseInvoice/` (command, result, handler throw), `InvoiceDetails.RejectedOn` and `CustomerComment` (reader passes null), `InvoiceAnswerEmail.Create` and the Invoice outbox port implementation (throw), DI; Api stubs: `reject` and `revise` routes (`501`), the two request DTOs, `InvoiceResponse` fields, `ErrorCodes` -- compiling stubs
- [x] `tests/*` per design note table 4.12 and the matrix: Domain (Reject, Revise, Reactivate, event), Application (Reject and Revise handlers, comment validator, email text and handler for both kinds), Infrastructure (repository races and lost save, `CK_Invoices_Rejection`, migration tests `AddInvoiceRejection` and `AddInvoiceEventEmail` with backfill, Invoice outbox: claim, lease, two workers, owner's email only), Api (`PublicInvoicesControllerTests.Reject.cs`, `InvoicesControllerTests` Revise, emails through the API, 429, `{redacted}` log, `ErrorCodesTests`, Job summary, Provider's `GET`) -- failing tests
- [x] STOP: report which tests fail and which pass, and wait for the developer to say "continue"

**Execution (phase 2, implementation, only on the developer's word):**
- [x] Domain: `Invoice.Reject`, `Revise`, `GuardRevisable`, `Reactivate` clears the rejection, `InvoiceEvent` comment; storage: `CK_Invoices_Rejection`, event type CHECK, `Email*` columns and index, migrations `AddInvoiceRejection` and `AddInvoiceEventEmail` (backfill), snapshot
- [x] Application and Infrastructure: `RejectInvoiceCommandHandler`, `ReviseInvoiceCommandHandler` (shared item step with `Update`), `InvoiceAnswerEmail`, the Invoice outbox, the second pass in the worker, `InvoiceReader` fields, DI and architecture allowances
- [x] Api: routes, DTO limits, `ApiProblems`; `error-messages.ts`, `openapi.json`, regenerated client; `server.md`, `epic-5-context.md`, XML docs of `LinkExpiresAt` and `GenerateLink`
- [x] Run the checks of CLAUDE.md "Commands" (format, Release build, tests, vulnerable packages, `npm run api:generate`, `npm run check`)

**Acceptance Criteria:**
- Given phase 1 is done, when the solution is built in Release, then it has 0 warnings, `dotnet format --verify-no-changes` passes, every existing test passes, and only the new tests fail (plus those true today).
- Given phase 2 is done, when `dotnet test -c Release` runs with Docker, then all tests pass, the two migrations apply and revert, and `has-pending-model-changes` reports none.
- Given an Invoice rejected from its link and one paid online, when the worker runs, then the account email gets exactly one message for each, with no link, and nothing for paid in cash.

## Implementation Notes

- Phase 1 (2026-12-14), done by a subagent, checked against the diff since `baseline_commit`: the Estimate answer-email pieces moved to `Application/AnswerEmails/` (`AnswerEmailPolicy`, `IAnswerEmailOutbox` with `AnswerEmailKind` and `ClaimedAnswerEvent`, `AnswerEmailToSend`, `AnswerEmailText`, `SendAnswerEmailsHandler`) and `AnswerEmailWorker`/`AnswerEmailOptions` (section `AnswerEmail`); Estimate log names kept, 2304 is now `AnswerEmailPassFailed`. Compiling stubs for Reject, Revise, `InvoiceAnswerEmail` and `InvoiceAnswerEmailOutbox`; the two routes answer 501; `InvoiceEvent.For` takes a comment (a real change).
- Phase 1 verification: Release build 0 warnings, `dotnet format` clean, `openapi.json` unchanged. `dotnet test -c Release` failing: Domain 33, Application 66, Infrastructure 28, Api 42, Architecture 1 (`IgnoreQueryFiltersTests`, which already expects `InvoiceAnswerEmailOutbox`). All are new tests except two failures not caused by this task (the `Europe/Kyiv` time zone is missing on this machine: `JobTests.CreatedOn_...` and `ProvidersControllerTests.Each_Provider_reads_its_own_profile`).
- Phase 2 must: remove the interim filter of `InvoiceRejected` in `InvoiceEventConfiguration.TypeCheckSql` together with migration `AddInvoiceRejection`; add per-kind log delegates to `SendAnswerEmailsHandler` (the Invoice log names, ids 2311–2316, are only constants now); make the worker loop over both outboxes (`GetServices<IAnswerEmailOutbox>()`, one handler per outbox, drop the plain `AddScoped<SendAnswerEmailsHandler>()`) and update the Estimate worker and outbox tests to that shape; commit the `openapi.json` the build rewrites; some assertions never run against working code (races, 11:30 PM, emails) may need small fixes. The failing email-through-the-API tests wait about 15 s each.
- Phase 2 (2026-12-14), done by a subagent, checked against the diff since `baseline_commit`: `Invoice.Reject`, `Revise`, `GuardRevisable` (Update and Revise share one private item step), `Reactivate` clears the rejection, migrations `AddInvoiceRejection` and `AddInvoiceEventEmail` (with the backfill), per-kind log delegates, the worker loops over both outboxes, routes, `error-messages.ts`, `openapi.json`, client, `server.md`, `epic-5-context.md`. Six Phase 1 test setups got a day and comment for `Rejected` rows (the new CHECK); two test bugs fixed (a reused version, a read through the Provider's reader).
- Phase 2 verification: format clean, Release build 0 warnings, `dotnet test -c Release` (Docker): Domain 770/771, Application 1091/1091, Architecture 22/22, Infrastructure 621/623 (2 skipped), Api 1031/1041 (9 skipped); the two failures are the missing `Europe/Kyiv` time zone on this machine. Client `npm run check` passes. Review patches: two tests added (worker isolation of the two outboxes, over-size body of the Invoice reject), run alone and green; one deferred item (`server.md` typo).

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap | No test that a failing Estimate pass does not skip the Invoice pass in one tick (`AnswerEmailWorker`) | medium | Both outboxes were registered only in a success-only test; the isolation the class comment promises was unpinned | patch (new `AnswerEmailWorkerTests` case) |
| 2 | blind | Over-size body of the Invoice reject is not tested; the test comment says `ApiExceptionHandlerTests` covers it, but it only had the Estimate route | medium | Verified in `ApiExceptionHandlerTests`: one reject case, `api/public/estimates/{token}/reject` | patch (new case for `api/public/invoices/{token}/reject`) |
| 3 | edge | `InvoiceAnswerEmailOutbox.FindAsync` reads `Total` live, so a revise before the send changes the total in the rejection email | low | Design note 2: the handler "reads the Invoice"; the Estimate email does the same; fixing means a snapshot column | rejected (low) |
| 4 | edge | `InvoiceAnswerEmail.Create` treats any non-Rejected type as "paid" | low | The enum has two values; a future one would need its own text anyway | rejected (low) |
| 5 | edge, blind | `AddInvoiceRejection.Down` fails once an `InvoiceRejected` event exists | low | Down of a CHECK over data is the same for earlier migrations; a Down that deletes events is destructive | rejected (low) |
| 6 | edge | `AddInvoiceRejection.Up` fails on legacy Rejected rows with no day or comment | false | Nothing could set `Rejected` before this task (no Reject code); decision 5 says existing rows pass | rejected (false) |
| 7 | edge | `Create` throwing inside `FindAsync` writes no mark | low | Attempts are counted at claim and the claim stops at `MaxTries`, so the event is not retried forever; building the text fails only on bad data | rejected (low) |
| 8 | blind | Pass-failure log does not name the kind | low | Estimate and Invoice passes log the exception type under 2304; per-kind names exist for the sends | rejected (low) |
| 9 | blind | Rate-limit test named "61st" uses limit 3 | low | Same name and setup as the existing Pay test | rejected (low) |
| 10 | blind | Log key and config section renamed without a bridge | false | Design note risks 2 and 3 decide it; no override exists in the repository | rejected (false) |
| 11 | blind | Shared handler keeps Estimate-named constants; per-kind copies of outbox, text and handler | false | Design note decisions A-A and B-A choose exactly this | rejected (false) |
| 12 | blind | Revise keeps a comment nobody can read; Reactivate clears it | false | Design note decisions 3, 7 and 8 | rejected (false) |
| 13 | blind | Reject never reads the Job; no test with a Completed Job | false | Only Pay completes a Job, which makes the Invoice Paid (409); a Canceled Job cancels the Invoice (410) | rejected (false) |
| 14 | blind | 409 "already answered" when the Invoice vanishes right after the save | low | Needs a delete between save and read; the comment explains it | rejected (low) |
| 15 | blind | Comment limit counts UTF-16 units | low | Same unit as the Estimate and `nvarchar(1000)` | rejected (low) |
| 16 | blind | Spec file is stale | false | Fix would edit this build's spec; the notes are updated by the workflow | rejected |
| 17 | blind | Typo and tree break in the `server.md` Invoice lines | low | Real: "…a Pay of a Canceled one) already answered…" has no separator; the file is an agent rule file | defer |
| 18 | blind | Generated files absent from the reviewed patch | false | They were left out of the review file on purpose; the migration tests check `HasPendingModelChanges` | rejected (false) |
| 19 | blind | No comment on `Invoice_not_revisable`; `AnswerEmailText.Encode` undocumented | low | Cosmetic | rejected (low) |

## Design Notes

Phase 2 does not start from this spec alone: re-read the tests written in phase 1, they fix the exact names and shapes (comment validator, handler constructors, `AnswerEmailToSend`, per-kind outbox) that the design note leaves open.

## Verification

**Commands:** run from `src/server`
- `dotnet format ServiceProvider.slnx --verify-no-changes` -- exit 0
- `dotnet build ServiceProvider.slnx -c Release` -- 0 warnings, 0 errors; `openapi.json` unchanged in phase 1
- `dotnet test ServiceProvider.slnx -c Release` -- phase 1: only new tests fail; phase 2: all pass (Docker required)
