---
title: '4.11-T1 Revise a Not approved Estimate (server)'
type: 'feature'
created: '2026-12-07'
status: 'done'
route: 'dispatch'
baseline_commit: 'd244dcee012964aeb7a9947ffacfff043002af61'
review_loop_iteration: 1
context:
  - '{project-root}/docs/design/epic4/story11/design-note-revise-a-not-approved-estimate-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider whose Estimate the Customer rejected (NotApproved) can't change it and send it again (issue #415).

**Approach:** Follow the approved design note. Add `POST /api/estimates/{id}/revise` (`{ items, version }`) that replaces the Line items of a NotApproved Estimate with the create/edit rules and makes it a Draft with a fresh 7-day link. Tests first: commit (A) = stubs + failing tests, commit (B) = code, `openapi.json`, regenerated client, docs.

## Boundaries & Constraints

**Always:**
- Handler order, clock read once: find through the isolation filter (404 `resource.not_found`) → `version` ≠ stored (409 `resource.changed_elsewhere`) → not NotApproved (400 `validation.failed`, `estimate.not_revisable` on `id`) → `EstimateValidator.ValidateItems` → `ValidateTaxRate` with the current Settings → `Estimate.Revise` → `EstimateChange.SaveAndReadBackAsync`; lost save → 409, no repeat; success → 200 with the Estimate read back (same body as GET).
- Domain `Revise(provider, utcNow, items)`: `GuardRevisable()` first (not NotApproved → `EstimateRuleException(EstimateRule.NotRevisable)`), owner check, shared `Prepare`, then `ApplyItems`, `Status = Draft`, `ApprovedOn` = `NotApprovedOn` = null, `LinkExpiresAt = utcNow + EstimateRules.LinkLifetime` (even if the old link still works), `Version++` once. Keep `LinkToken`, `CustomerComment`, `Number`, `CreatedOn`, Customer/Job copies. A refused call changes nothing. No event.
- Same items as stored → 200, Draft, version + 1, new 7 days.
- `EstimateReader` and `PublicEstimateReader` return `CustomerComment` only while `NotApprovedOn` is set, else null (human decision, 2026-12-07, review finding 1): Revise clears `NotApprovedOn`, so a revised Draft hides the comment; a rejected then Canceled Estimate keeps showing both, as 4.8-T1 decision 9 says.
- New code `estimate.not_revisable` in `EstimateErrorCodes`, published in `ErrorCodes`, client text "This estimate can't be revised any more."; `ReviseEstimateRequest` with the edit's `[RequestSizeLimit]` (64 KB), `JsonRequired` strict `version`, items limits in `EstimateLimitsSchemaTransformer`. Controller remarks on one line.
- Update `.claude/rules/server.md`, the 4.6-T1 note and the 4.7-T1 note line: `GenerateLink` is no longer the only writer of `LinkExpiresAt`.

**Never:** No change to `PUT`/`DELETE`/link/answer behaviour or the 4.7-T1 check order; no migration; no new event type; no client UI (4.11-T2). No commit without the human's yes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Revise | NotApproved, current version, changed price | 200: Draft, new totals, same number/createdOn/link token, `linkExpiresAt` = now + 7 days, `notApprovedOn` and `customerComment` null, version + 1 | N/A |
| Customer side | after Revise | public `/version` = new version; public GET 200 Draft, no answer | N/A |
| Expired old link | old `linkExpiresAt` passed, Revise | public GET 200 Draft view, not 404 | N/A |
| Second reject | Revise, then Reject "Is $140 ok?" | Provider and public GET show only "Is $140 ok?" | N/A |
| Tax | stored 8.25%, Settings 9% | revised at 9% | N/A |
| Not revisable | Draft / Approved / Canceled, current version | 400 `estimate.not_revisable` on `id` | nothing saved |
| Stale | old version | 409 `resource.changed_elsewhere` | nothing saved |
| Bad items | none, 21, bad field, Taxable with rate 0 | 400 with the edit's codes | nothing saved |
| Isolation | Provider B / no token | 404 / 401 | N/A |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Estimates/Estimate.cs` -- add `Revise`, `GuardRevisable`; reuse private `Prepare`/`ApplyItems` as `Update` does. `EstimateRule.cs` -- add `NotRevisable`.
- `ServiceProvider.Application/Estimates/UpdateEstimate/*` -- the template for new `ReviseEstimate/` (`ReviseEstimateCommand(EstimateId, Items, Version)`, handler with the same ctor deps, `ReviseEstimateResult`/`ReviseEstimateStatus` with `Changed, Invalid, NotFound, ChangedElsewhere`). Register in `Application/DependencyInjection.cs`.
- `Application/Estimates/EstimateErrorCodes.cs`, `EstimateRuleErrors.cs` -- the code and the `NotRevisable` → `id` mapping.
- `Infrastructure/Persistence/EstimateReader.cs` (~l.54), `PublicEstimateReader.cs` (~l.54) -- projection `CustomerComment` by status.
- `Api/Controllers/EstimatesController.cs` -- `ReviseAsync` (`[HttpPost("api/estimates/{id:guid}/revise", Name = "ReviseEstimate")]`, `no-store`, `ToItems`, a `ToActionResult` like Update's). `Api/Dto/ReviseEstimateRequest.cs` (copy `UpdateEstimateRequest`). `Api/Errors/ErrorCodes.cs` (`EstimateNotRevisable`), `EstimateLimitsSchemaTransformer.cs`.
- Tests to extend: `Domain.Tests/Estimates/EstimateTests.Revise.cs` (new partial; reuse `Given`, `SetStatus`, `Snapshot` from `EstimateTests.cs`, `Answer` helper from `EstimateTests.Answer.cs`), `Application.Tests/Estimates/ReviseEstimate/ReviseEstimateCommandHandlerTests.cs` (copy `UpdateEstimateCommandHandlerTests` setup), `Api.Tests/Controllers/JobsControllerTests.EstimateRevise.cs` (new partial; reuse `SetUpTaxAsync`, `GenerateLinkAsync`, `MoveLinkTimeBackAsync`, `SetEstimateStatusAsync`; answer through the public routes as `PublicEstimatesControllerTests.Answers` does), `Api.Tests/Errors/ErrorCodesTests.cs`, `EstimateLimitsSchemaTransformerTests.cs`.
- Client: `src/client/src/app/api/error-messages.ts` (after `Estimate_not_draft`).

## Tasks & Acceptance

**Execution:**
- [x] Phase A: stubs (`Revise` and handler throw `NotImplementedException`; enum value, code, DTO, action, DI wired so tests compile) + failing tests for every matrix row and the reader rule -- tests-first -- then HALT and ask the human to commit (A)
- [x] Domain `Revise`/`GuardRevisable` -- Domain tests pass
- [x] Application handler and result -- Application tests pass
- [x] Readers' comment rule -- Api tests pass
- [x] Api action, DTO, code, transformer -- Api tests pass
- [x] `dotnet build` (rewrites `openapi.json`), `npm run api:generate`, client text
- [x] `.claude/rules/server.md` (Estimate.cs, EstimateRule, Application `ReviseEstimate/`, readers), 4.6-T1 and 4.7-T1 notes

**Acceptance Criteria:**
- Given the commit (A) tests, when the server tests run after (B), then all pass (11 skipped as before) and no committed assertion was relaxed.
- Given a revised Estimate, when the Provider edits, deletes or generates its link, then they work as on any Draft.
- Given the regenerated client, when `npm run check` runs, then it passes.

## Implementation Notes

- Commit (A) is 2df57970; no committed test was changed in (B) (`git diff -- src/server/tests` is empty).
- `Estimate.Revise`: `GuardRevisable`, the owner check and `Prepare` run before anything changes; then `ApplyItems`, Draft, `ApprovedOn` and `NotApprovedOn` null, `LinkExpiresAt = utcNow + LinkLifetime`, `Version++` once. `CustomerComment` and `LinkToken` stay.
- `ReviseEstimateCommandHandler` reads the clock once, after every check, and saves with the `asOf` overload of `EstimateChange.SaveAndReadBackAsync`, so the read back decides the link at that same moment (as Generate link does); the handler test pins one clock read.
- The comment rule is one projection in each reader: `CustomerComment = Status == NotApproved ? CustomerComment : null`. Updated with it: the doc comments of `EstimateResponse`, `PublicEstimateResponse`, `EstimateDetails` and `PublicEstimateView`, and the `linkExpiresAt` text of Generate link ("or after a revise"); they reach `openapi.json`.
- `EstimateLimitsSchemaTransformer` publishes 1 to 20 items on `ReviseEstimateRequest` too.
- Client: `npm run api:generate` (new `ReviseEstimate` call, `ReviseEstimateRequest`, `Estimate_not_revisable`) and the text "This estimate can't be revised any more." in `error-messages.ts`.
- Docs: `.claude/rules/server.md` (Estimate.cs, EstimateRule, `ReviseEstimate/`, EstimateChange, both readers), the 4.6-T1 note (decision 6, a "Revise" bullet) and the 4.7-T1 note (the "only writer of the expiry" line).
- Local only: `EstimateLinkTokenRedactionTests.A_request_to_a_public_route_does_not_write_the_token_to_a_log_of_the_real_host` fails on a machine with the git-ignored `ServiceProvider.Api/appsettings.json`: its `Logging:LogLevel:Microsoft.AspNetCore = Warning` hides the Information "Request starting ... /api/public/estimates/{redacted}" log the test looks for. It passes on a clean checkout (as in CI) and with `Logging__LogLevel__Microsoft.AspNetCore=Information`. Not changed here.

- Final verification (2026-12-07, after review loop 1): `dotnet format` clean; Release build 0 warnings; tests Domain 645, Application 872, Architecture 20, Infrastructure 474 (2 skipped), Api 796 (9 skipped), none failed (run with `Logging__LogLevel__Microsoft.AspNetCore=Information`, because the local git-ignored `appsettings.json` sets it to Warning and `EstimateLinkTokenRedactionTests` needs the request log); no vulnerable packages; `npm run api:generate` and `npm run check` pass (two SCSS budget warnings, not from this change).

- bmad-review (2026-12-07): 18 findings, 3 applied with the human's yes: the Revise remarks and the `version` doc say "a version that is not the Estimate's"; the dead `ApprovedOn = null` is removed from `Revise` (a Not approved Estimate never has `ApprovedOn`, so the frozen "`ApprovedOn` = `NotApprovedOn` = null" still holds); two Api tests pin the comment rule after Revise then Cancel, and Revise then Approve. Rerun: Domain 645, Application 872, Architecture 20, Infrastructure 474 (2 skipped), Api 798 (9 skipped), none failed; `npm run check` passes.

## Spec Change Log

- **Review loop 1 (finding 1, intent_gap):** the comment rule "only while NotApproved" hid the comment of a rejected then Canceled Estimate, against 4.8-T1 decision 9. The human chose "while `NotApprovedOn` is set"; the frozen Always line is amended. Known-bad state avoided: `notApprovedOn` shown without its comment. KEEP: everything else of phase B (Domain `Revise`, handler, controller, DTO, codes, transformer, docs); only the two reader projections, their doc lines (DTOs, `EstimateDetails`, `PublicEstimateModels`, rules, note) and the tests change.

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | blind, gap (other) | A rejected then Canceled Estimate now shows `notApprovedOn` but `customerComment` null on the Provider's GET; before, both | medium | `Cancel` keeps the answer and the 4.8-T1 note (decision 9) says "the Provider still sees the answer of a Canceled Estimate"; the frozen rule "only while NotApproved" hides it. The card and 4.8-T1 disagree | intent_gap |
| 2 | gap | The Canceled branch of the comment rule is not tested | medium | The reader theory has only Draft and Approved (`JobsControllerTests.EstimateRevise.cs:351-352`) | patch, after #1 is decided |
| 3 | edge, blind | Revise doesn't check a Completed Job; the Customer could approve a paid Job's Estimate | maybe-false | `Job.Complete` has no caller outside tests (Epic 8 adds it), so no Job can be Completed today; real once Epic 8 ships | defer (medium, unverified) |
| 4 | edge, blind | Revise with a null `LinkToken` leaves a link time with no token, so Generate link refuses for 7 days | low | Unreachable: NotApproved is set only by `Reject` through the link, so a token exists; the fix is a new guard | reject |
| 5 | edge | Deleting a revised Draft (or its Job) cascades away its `EstimateEvents` and the rejection comment | medium | Real, but the cascade and "a Draft can be deleted" are 4.8-T1 and 4.4-T1 rules, already reachable after Move to Active; the 4.11-T1 note (risk 4) accepts it | defer |
| 6 | blind | `Estimate.cs` property docs of `CustomerComment`, `LinkExpiresAt`, `LinkToken` don't mention Revise; "null otherwise" is now wrong | low | Read at `Estimate.cs` property summaries; direct doc correction | patch |
| 7 | blind | The Approved case of the reader test passes without the projection | false | The test writes the status to the database with the comment kept (`SetEstimateStatusAsync`, l.359), so the projection is exercised; the Api test goes through both readers | reject |
| 8 | blind | No Api test that an answer with the old version after Revise is 409 | low | The 4.8-T1 stale-version test is generic; one Api test pins the safeguard named in risk 2 | patch |
| 9 | blind | Remarks say "older version" but the check is `!=` | low | Same wording and check as the edit and delete (4.4-T1) | reject |
| 10 | blind | No record of what was rejected or that a revise happened | low | By design (no event, note section 7 question for the BA timeline) | defer |
| 11 | blind | The 64 KB limit is tested only by reflection | false | The same as the edit; `ApiExceptionHandler` maps a 413 the same way for every endpoint | reject |
| 12 | blind | The handler duplicates the edit's; `ApprovedOn` cleared needlessly | low | Accepted in note decision A (separate handler); clearing `ApprovedOn` is harmless | reject |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass, no warnings, `openapi.json` updated
- `cd src/client && npm run api:generate && npm run check` -- expected: pass
