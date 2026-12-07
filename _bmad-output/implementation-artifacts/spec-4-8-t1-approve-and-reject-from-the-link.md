---
title: '4.8-T1 Approve and Reject an Estimate from the link (server)'
type: 'feature'
created: '2026-12-06'
status: 'done'
baseline_commit: '15acbfbd48d234a9623275d25ac837d4b9e1d5f0'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story8/design-note-approve-and-reject-from-the-link-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Customer can open the Estimate link (4.7-T1) but can't answer it (issue #412).

**Approach:** Follow the approved design note. Add `POST /api/public/estimates/{token}/approve` (`{ version }`) and `/reject` (`{ version, comment }`), no sign-in, one Application handler sharing 4.7-T1's check order; store the answer and an `EstimateEvents` row in one save. The failing tests and stubs are committed (15acbfbd): make them pass without weakening any.

## Boundaries & Constraints

**Always:**
- Order, clock read once: token shape (no lookup) → find by token (404 `estimate.link_expired`) → Canceled 410 `estimate.canceled` → Approved/NotApproved 409 `estimate.already_answered` with `answer { approvedOn, notApprovedOn, customerComment }` → Draft without a working link 404 → `version` ≠ stored 409 `resource.changed_elsewhere` → Reject only: comment errors `400 validation.failed` on field `comment` (`estimate.comment_required`, `estimate.comment_too_long`).
- Domain: `Approve(utcNow, tz)` / `Reject(comment, utcNow, tz)`: Canceled → `EstimateRuleException(NotDraft)`, answered → `AlreadyAnswered`, bad comment → `ArgumentException`; set status, day by `JobRules.TodayIn`, comment by `EstimateRules.CleanComment` (`Trim`, null when blank, max 1,000 after trim, stored as typed), `Version + 1`, return `EstimateEvent.For(...)`; link fields untouched. `Reactivate` also clears the three answer fields; `Cancel` keeps them.
- Lost save (`ChangedElsewhere`): find by token again; answered → AlreadyAnswered with that answer; Draft or gone → ChangedElsewhere. Success → `200` with the view read back by `IPublicEstimateReader.FindAsync`.
- `AppDbContext.ActAsProvider(id)`: throws `ArgumentException` on `Guid.Empty`, `InvalidOperationException` when a Provider is signed in or it already acts as another; same id again allowed. Only `PublicEstimateRepository` calls it, right after the tracked, filter-ignoring lookup by token (with the Provider's `TimeZoneId`).
- `HttpCurrentProvider` returns null when the request path starts with `/api/public` (case-insensitive, segment boundary: `/api/publicity` is not public).
- `EstimateEvents`: Id, ProviderId (`IProviderOwned`), EstimateId (FK cascade), Type (enum as string, nvarchar(40), CHECK `CK_EstimateEvents_Type` from the enum), OccurredAt, On (date), Comment (nvarchar(1000) null). Estimates: `ApprovedOn`, `NotApprovedOn` (date null), `CustomerComment` (nvarchar(1000) null). One migration `AddEstimateAnswer`.
- Readers fill the stored answer (`EstimateReader`, `PublicEstimateReader`); `EstimateResponse` gets `notApprovedOn`; `ApiProblemDetails` gets optional `answer` (omitted when null). Same rate-limit policy (class attribute). Controller remarks on one line.
- Publish the three codes in `ErrorCodes`; client texts: already_answered "You have already answered this estimate.", comment_required "Please tell us what to change.", comment_too_long "This is too long. Please shorten it.".

**Never:** No page or client UI (4.8-T2), Draft Invoice (5.1), email (4.10), Revise (4.11); nothing reads the events. No change to the 4.7-T1 rate limit, headers middleware or redaction. No commits.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Approve | working Draft, current version | `200` view, `approvedOn` = Provider's day (07:30 UTC Dec 6 → Dec 5 in LA), version + 1, one event | N/A |
| Reject | comment "  Can you do $150?\n " | `200`, comment trimmed, `notApprovedOn`, one event with comment | N/A |
| Bad comment | blank / 1,001 after trim | `400 validation.failed`, error on `comment` | nothing saved |
| Second answer | already answered, any version | `409 estimate.already_answered` + `answer` | nothing changes |
| Two at once | parallel approve + reject | one `200`, one `409 estimate.already_answered`, one event | lost save re-read |
| Stale | version older than stored | `409 resource.changed_elsewhere` | nothing saved |
| Gone | unknown, bad shape, deleted, expired / Canceled | same `404` body as GET / `410` | N/A |
| Signed in | another Provider's token on the link | `200`, saved as the Estimate's Provider | token ignored |

</frozen-after-approval>

## Code Map

- `ServiceProvider.Domain/Estimates/Estimate.cs`, `EstimateEvent.cs`, `EstimateRules.cs`, `EstimateRule.cs` -- stubs `Approve`, `Reject`, `CleanComment`; `Reactivate` change. `JobRules.TodayIn` gives the day.
- `ServiceProvider.Application/Estimates/PublicEstimates/AnswerEstimate/*`, `IPublicEstimateRepository.cs` -- stubs: handler, validator (`EstimateCommentValidator.CommentField`), result (`PublicEstimateAnswer`). Reuse `PublicEstimateQueryHandler`'s shape check (`EstimateLinkToken.IsWellFormed`, `EstimateRules.IsLinkWorking`); `EstimateError`.
- `ServiceProvider.Infrastructure/Persistence/AppDbContext.cs` (`ActAsProvider` stub; add `DbSet<EstimateEvent> EstimateEvents`; the filter reads `CurrentProviderId`), `PublicEstimateRepository.cs` (stub; copy `EstimateRepository.SaveChangesAsync` concurrency handling: `ChangeTracker.Clear()` on `DbUpdateConcurrencyException`), `Configurations/EstimateConfiguration.cs` (remove the three `Ignore` stubs, map the columns), new `Configurations/EstimateEventConfiguration.cs`, `EstimateReader.cs`, `PublicEstimateReader.cs` (`ApprovedOn: null` etc.). Migration via `dotnet tool run dotnet-ef migrations add AddEstimateAnswer` (see server rules).
- `ServiceProvider.Api/Controllers/PublicEstimatesController.cs` -- two actions; map outcomes (`ApiProblems.ToResult`); `Dto/` request records (`ApproveEstimateRequest`, `RejectEstimateRequest`), `ApiProblemDetails.cs`, `EstimateResponse.cs`, `Errors/ApiProblems.cs` (`EstimateAlreadyAnswered(answer)`), `Errors/ErrorCodes.cs`, `Auth/HttpCurrentProvider.cs`. Field errors: see how `EstimatesController` maps `EstimateError` to `ApiFieldError`.
- Existing tests to update (not weaken): `AddEstimatesMigrationTests` column list; `JobsControllerTests.EstimateLink.cs` / `.Estimates.cs` property-name lists (+ `notApprovedOn`).
- Client: `src/client/src/app/api/error-messages.ts`; fixtures `features/estimates/estimates.testing.ts`, `estimate.service.spec.ts` (+ `notApprovedOn: undefined`).

## Tasks & Acceptance

**Execution:**
- [x] Domain files above -- implement the stubs and `Reactivate` -- Domain tests
- [x] Application `AnswerEstimate/*` -- handler and validator -- Application tests
- [x] Infrastructure: `ActAsProvider`, `PublicEstimateRepository`, configurations, readers, migration -- Infrastructure and architecture tests
- [x] Api: controller, DTOs, problems, codes, `HttpCurrentProvider` -- Api tests
- [x] Update the existing tests named in the Code Map
- [x] `dotnet build` (rewrites `openapi.json`), `npm run api:generate`, client texts and fixtures
- [x] `.claude/rules/server.md` Project Structure lines for the new files (exact path)

**Acceptance Criteria:**
- Given the committed failing tests, when the server tests run, then every test passes (11 skipped as before) and no committed assertion was relaxed.
- Given an answered Estimate, when the Provider edits or deletes it, then `400 estimate.not_draft` on `id`.
- Given the regenerated client, when `npm run check` runs, then it passes.

## Implementation Notes

- `PublicEstimateQueryHandler` got an `internal static CheckLink` (Canceled, then answered, then a Draft needs a working link), used by both handlers so the order lives in one place; its behaviour is unchanged.
- `EstimateEvents.ProviderId` has a `Restrict` FK to `Providers`: SQL Server refuses a second cascade path (Providers to Estimates to EstimateEvents); the events still go with their Estimate by the cascade FK.
- Test fixes, no assertion relaxed: the three Los Angeles Api tests sign in on the real time (`MutableTimeProvider`, then `MoveTo`), because the access token is checked against the clock; the Application lost-save test uses a second Draft for its second call (the first answer had already changed the first object in memory).
- Existing lists extended: `AuthenticationTests` anonymous routes, `AddEstimatesMigrationTests` columns, `JobsControllerTests` Estimate property names.
- Matrix audit: every row has an Api test in `PublicEstimatesControllerTests.Answers.cs` (Approve, Reject, comment theory, second answer, two at once, stale, gone/Canceled theory, signed in), and the edit/delete criterion `After_an_answer_the_Providers_edit_and_delete_are_400_not_draft`.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|-------|---------|---------|----------|-------|
| 1 | edge, blind | A lost save to a Cancel answers 409 changed_elsewhere, not 410 | medium | `LostSaveAsync` checked only "answered"; a Cancel raises Version, so the reload gets 410. Deleted stays 409 as the spec says | patch: Canceled → 410, Application test |
| 2 | edge | FK violation on the event INSERT if the Draft is deleted before the save | maybe-false | Depends on whether SQL Server reports error 547 before EF reads the zero-row UPDATE | defer; then confirmed by a test in `bmad-review` (500) and fixed: FK 547 on `FK_EstimateEvents_Estimates_EstimateId` → ChangedElsewhere |
| 3 | blind | Saved answer reported as 409 when the read-back finds nothing | low | Needs a Cancel and a delete of the Job within milliseconds of the save; fix adds a branch | reject |
| 4 | blind | Anonymous POSTs accept the default 30 MB body | medium | The project caps JSON bodies with `[RequestSizeLimit]` (Estimates 64 KB); these were left at the default | patch: 16 KB on both, metadata test |
| 5 | blind | `ToResult` default branch quietly maps any new outcome to 404 | low | Direct correction | patch: explicit `LinkExpired`, `UnreachableException` |
| 6 | blind | `comment` both `required` and nullable in openapi.json | low | The contract is stricter than the server; a client following it always sends the key; nothing fails | reject |
| 7 | blind | No CHECKs tying the answer fields together | low | The domain is the only writer; adds schema beyond the note | reject |
| 8 | blind | No migration test for `EstimateEvents` | false | `AddEstimateAnswerMigrationTests` (commit A) checks columns, CHECK, cascade, Down and pending changes | reject |
| 9 | blind, gap | Restrict FK to Providers not tested against Provider deletion | low | No production path deletes a Provider | defer (note for account deletion) |
| 10 | blind | Los Angeles tests depend on the real clock | false | Moving back to Dec 6 always lands before an expiry of real now + 7 days; the token is checked on real time; negative `Advance` already runs today | reject |
| 11 | blind | 1,000 "characters" counted in UTF-16 code units | false | Same unit as `nvarchar(1000)` and HTML `maxlength`, so server, column and a client counter agree | reject |
| 12 | blind | Comment validated twice (validator and domain) | false | Both use `CleanComment` and `CommentMaxLength`; the same validator-plus-domain-guard pattern as `EstimateValidator` and `Estimate.Prepare` | reject |
| 13 | blind | No log line when an answer is saved | false | Each answer writes an `EstimateEvents` row with time and day in the same save | reject |
| 14 | blind | Spec still in-review with empty logs | false | Written during this review; fix would edit the spec | reject |
| 15 | blind | Unclear comment in `error-messages.ts` | low | "The comment texts are on comment." | patch: reworded |
| 16 | gap | Two-at-once Api test may not reach the lost-save branch | low | Asserts pass either way; the branch is covered by Application and Infrastructure tests | reject |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass, no warnings, `openapi.json` updated
- `cd src/server && dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: none
- `cd src/client && npm run api:generate && npm run check` -- expected: pass
