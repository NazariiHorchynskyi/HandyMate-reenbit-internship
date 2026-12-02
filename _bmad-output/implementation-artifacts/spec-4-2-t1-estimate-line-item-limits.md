---
title: '4.2-T1 Estimate Line item limits'
type: 'feature'
created: '2026-12-01'
status: 'done'
route: 'dispatch'
baseline_commit: '2e77f2ed5d7d7154031ad53be427e78f545ee69e'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story2/design-note-estimate-line-item-limits.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `POST /api/jobs/{jobId}/estimates` accepts any number of Line items and any quantity up to `int.MaxValue`, so the subtotal can pass the exact range of JavaScript numbers (issue #360, deferred work from 4.1-T1). The nine `estimate.item_*` codes are returned but not published, so the client has no texts for them.

**Approach:** Follow the approved design note. Put `MaxItems = 20` and `QuantityMax = 999` in `EstimateRules`, enforce them in the validator, in `Estimate.Create` and in a database CHECK, publish the ten codes with texts, regenerate the contract and client. Tests first.

## Boundaries & Constraints

**Always:**
- Check order unchanged up to `estimate.items_required`; then more than 20 items returns only `estimate.too_many_items` on `items` (item fields not checked). Item fields still all reported at once.
- `quantity` valid range 1 to 999; outside is `estimate.item_quantity_out_of_range` on `items[i].quantity`.
- CHECK `CK_EstimateLineItems_Quantity` = `[Quantity] BETWEEN 1 AND 999`, SQL built from `EstimateRules` constants (as `StatusCheckSql`); one migration `AddEstimateLineItemQuantityCheck`.
- Texts exactly as design note section 2 table (name, price, type and tax reuse the My Items texts; `estimate.too_many_items` "An estimate can have up to 20 items."; quantity "Enter a quantity." / "Enter a quantity from 1 to 999.").
- Update the 4.1-T1 design note contract rows for `items` and `items[].quantity`, and close the 4.1-T1 deferred-work quantity entry.

**Never:**
- Build the picker, rows, stepper or totals (4.2-T2, 4.2-T3) or tax (4.3). No CHECK on the item count or price. No other behavior change.
- Stage `.claude/`, push, or commit anything; the developer makes both commits.

**Decisions:**
- Test-first (developer, 2026-12-01): write the failing tests (with only the stubs needed to compile, e.g. new constants), run them to show they fail, then HALT for the developer to commit (a). Only then write the code for commit (b).
- Spec length: the developer kept the full spec (about 1,860 tokens).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 20 items | Active Job, 20 valid items | `201`, 20 items saved | N/A |
| 21 items | 21 items (some also invalid) | `400`, only `estimate.too_many_items` on `items` | nothing saved, no number used |
| Quantity limit | quantity 999 / 1000 / 0 | 999 saved; 1000 and 0 give `estimate.item_quantity_out_of_range` on `items[i].quantity` | nothing saved |
| Order | 21 items on a Canceled Job / Job with Estimate | `job.locked` / `409 estimate.already_exists` | nothing saved |
| Domain guard | `Estimate.Create` with 21 items or quantity 1000 | `ArgumentException`, no number taken | N/A |
| Database | raw INSERT of quantity 0 or 1000 / 999 | refused by CHECK / stored | N/A |
| Client | every `ApiProblemDetailsCode` | has a non-empty text | compile error otherwise |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Estimates/EstimateRules.cs` -- add `MaxItems`, `QuantityMax`; `IsValidQuantity` becomes `1..QuantityMax`.
- `src/server/ServiceProvider.Domain/Estimates/Estimate.cs` -- `Create`: after the empty check, throw `ArgumentException` when `items.Count > MaxItems` (before `TakeNextEstimateNumber`); update `GuardItem` message and `<param name="items">` doc.
- `src/server/ServiceProvider.Application/Estimates/EstimateErrorCodes.cs` -- add `TooManyItems = "estimate.too_many_items"`; drop "not published" wording here and in `EstimateItemErrorCodes.cs`.
- `src/server/ServiceProvider.Application/Estimates/EstimateValidator.cs` -- count check after `ItemsRequired`, returns early.
- `src/server/ServiceProvider.Infrastructure/Persistence/Configurations/EstimateConfiguration.cs` -- `items.ToTable("EstimateLineItems", t => t.HasCheckConstraint(...))`, SQL from `EstimateRules`.
- `src/server/ServiceProvider.Infrastructure/Persistence/Migrations/` -- generate with `dotnet-ef migrations add AddEstimateLineItemQuantityCheck` (command in server.md).
- `src/server/ServiceProvider.Api/Errors/ErrorCodes.cs` -- add `EstimateTooManyItems` and nine `EstimateItem*` constants; rewrite the Estimate comment block. `ErrorCodes.All` feeds the OpenAPI enums.
- `src/server/ServiceProvider.Api/Dto/CreateEstimateRequest.cs`, `CreateEstimateItemRequest.cs` -- doc comments give 1-20 items and 1-999 quantity.
- `src/client/src/app/api/error-messages.ts` -- ten texts; replace the "not published" comment.
- Tests to extend: `tests/ServiceProvider.Domain.Tests/Estimates/EstimateRulesTests.cs` and `EstimateTests.cs`; `tests/ServiceProvider.Application.Tests/Estimates/EstimateValidatorTests.cs` and `CreateEstimate/CreateEstimateCommandHandlerTests.cs`; `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.Estimates.cs`; `tests/ServiceProvider.Api.Tests/Errors/ErrorCodesTests.cs` (two tests assert 2 published codes and 9 unpublished: change to 3 and all published); new `tests/ServiceProvider.Infrastructure.Tests/Persistence/Migrations/AddEstimateLineItemQuantityCheckMigrationTests.cs` modeled on `AddJobStatusesMigrationTests.cs` (raw SQL, `#nullable enable` header); `src/client/src/app/api/error-messages.spec.ts` (add an Estimate texts block).
- Docs: `docs/design/epic4/story1/design-note-estimate-create-and-read-endpoints.md` contract rows; `_bmad-output/implementation-artifacts/deferred-work.md` entry at line ~279.

## Tasks & Acceptance

**Execution:**
- [x] Tests listed in the Code Map -- failing tests for every matrix row, the published codes and the texts -- tests first
- [x] `EstimateRules.cs`, `Estimate.cs`, `EstimateErrorCodes.cs`, `EstimateItemErrorCodes.cs`, `EstimateValidator.cs` -- limits and count check
- [x] `EstimateConfiguration.cs` + migration -- CHECK on quantity
- [x] `ErrorCodes.cs`, DTO docs, `openapi.json` (Release build), `npm run api:generate`, `error-messages.ts` -- publish codes and texts
- [x] 4.1-T1 design note and `deferred-work.md` -- contract rows and close the quantity entry

**Acceptance Criteria:**
- Given the code, when `dotnet format --verify-no-changes`, `dotnet build -c Release`, `dotnet test -c Release` and `npm run check` run, then all pass and `openapi.json` and `src/app/api/generated` have no uncommitted diff after regeneration.
- Given the new migration, when the model is compared, then there are no pending model changes and the migration only adds the CHECK.

## Implementation Notes

- Commit (a) `ee5887b4ce89e37d5a09649fe77b1b85af4f65be` holds the failing tests and the two stubs (`MaxItems`/`QuantityMax`, `TooManyItems`).
- `src/client/src/app/features/home/home-page/home-page.spec.ts` got `estimate: undefined` in its fixture: `npm run check` already failed on the base since 4.1-T1 made `estimate` required.
- `epic-4-context.md` was recompiled by this build (planning docs were newer than it).

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| Migration fails if a saved Line item has quantity outside 1-999 (edge, blind) | false | rejected | The 4.1 Estimate commits are not on `origin/main` (`git merge-base --is-ancestor 1da095bc origin/main` is no), so no deployed database has the table rows; staging gets AddEstimates and the CHECK together. Design note risk 6 covers local databases. |
| Designer.cs of the migration is untracked and could be left out of the commit | false | rejected | Not a code defect; the developer commits both files. Flagged in the presentation. |
| Spec Verification lacks pre-deploy check, pending-model command, audits; empty log sections; no final newline | low | rejected | Fix edits this build's spec. |
| epic-4-context.md says the database enforces the Line item limits; only quantity has a CHECK | low | patch | Wrong sentence in agent context; direct correction. |
| epic-4-context.md rewrite is unrelated churn | false | rejected | Produced by this build's own step 1 recompile (planning docs were newer); belongs in a separate commit, flagged in the presentation. |
| home-page.spec.ts fix is unrelated | false | rejected | Needed for `npm run check` to pass: the fixture lacked `estimate` since 4.1-T1; flagged in the presentation. |
| "Story 4.2" in comments is ambiguous between epics.md and GitHub numbering | low | rejected | The repo cites GitHub story numbers everywhere and the comments also cite #245; no one is misled in practice. |
| OpenAPI has no minimum/maximum or maxItems for the limits | low | rejected | Needs a new schema transformer (new surface); the client gets the limits from the design note. |
| ErrorCodesTests does not pin each new ErrorCodes constant to its Application constant | low | rejected | A swap would only rename a published constant; handlers use the Application constants, so no runtime effect. |
| error-messages.spec.ts comment says the codes are unpublished and uses plain strings | low | patch | Stale after this change; switch to `ApiProblemDetailsCode` members and drop the comment. |
| Migration test for an update to 1000 does not check the constraint name | low | patch | Any SqlException passes it; add the same `Assert.Contains(CheckName, ...)` as the insert test. |
| Migration test helpers use hand-written column lists, repeated options, no cleanup | low | rejected | Same pattern as the other migration tests (AddJobStatusesMigrationTests); a shared refactor is out of this change. |
| Uneven boundary coverage (no Api test of 21 valid items or quantity 1; Domain test does not check ParamName) | low | rejected | Each boundary is covered at the validator, handler and Domain layers. |
| Count check hides item field errors, costing a second round trip | false | rejected | The frozen intent requires it ("item fields not checked"); the form never sends more than 20. |
| .claude/rules/server.md still says Line item codes are not published and omits the new limits | low | defer | Fix edits an agent-context file; done in CLAUDE.md flow step 6. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: succeeds; `openapi.json` lists the ten new codes
- `dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker needed; `Europe/Kyiv` failures on this machine are known environment issues)
- `cd src/client && npm run api:generate && npm run check` -- expected: passes
