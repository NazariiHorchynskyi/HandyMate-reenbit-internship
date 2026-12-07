---
title: '4.4-T1 Edit and delete a Draft Estimate API (server)'
type: 'feature'
created: '2026-12-03'
status: 'done'
baseline_commit: '9be9b97732439513c7d83b4f0187ae4aa07239ad'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story4/design-note-edit-and-delete-a-draft-estimate-api.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Draft Estimate can be made but not changed or removed. The Provider cannot fix a Line item, and a Job cannot get a new Estimate after a wrong one (issue #383).

**Approach:** Follow the approved design note. `PUT /api/estimates/{id}` replaces the Line items of a Draft and recalculates tax and totals with the current Settings; `DELETE /api/estimates/{id}?version=N` removes a Draft with its Line items. Tests first.

## Boundaries & Constraints

**Always:**
- Edit check order: `404`, stale `version` (`409`), not a Draft (`400 estimate.not_draft` on `id`), `items_required`, `too_many_items`, every item field, then (only when the fields are valid) `estimate.tax_rate_required` on `items`. Delete: `404`, `409`, `estimate.not_draft`. Nothing is saved on any error.
- Another Provider's Estimate gives the same `404` as a missing one. A body without `version` or with it as text, and a missing or non-numeric `version` query, is `400 validation.failed` without field errors.
- `Estimate.Create` and the new `Estimate.Update` share one private method with the item count check, `GuardItem`, `IsTaxRateMissing`, the tax copy, `Subtotal`/`Tax`/`Total` and the new Line items (`Position` = order sent). All checks run before any state changes; `Create` takes no number on a refusal, `Update` keeps the old items on a refusal.
- `Update` replaces the items with new ids, copies the tax name and rate from the Provider's current Settings, and raises `Version` by 1. Number, `CreatedOn`, Customer copy, address, Job, status and `LastEstimateNumber` stay. Provider and Job `Version` are not raised.
- `Estimate.GuardDraft()` throws when the status is not Draft; `Update` calls it, the Delete handler calls it before `Remove`. The Domain rule maps to `estimate.not_draft` ("This estimate can't be changed any more." in `error-messages.ts`), published in `ErrorCodes`, `openapi.json` and the regenerated client.
- Delete removes the Estimate with its Line items in one save; the Job's `estimate` becomes null and a new `POST` is allowed; the next number is E-0002, never E-0001 again. `204`.
- `PUT` reuses `CreateEstimateItemRequest` and the create size limit. Answer `200` with the Estimate read back (same body as `GET`).
- `IEstimateRepository` gets `FindAsync` (tracked, with Line items, through the isolation filter) and `Remove`; the save result tells a stale version. The item mapping and the save-and-read-back step move to a shared place used by Create and Update. Remarks of the new actions stay on one line.

**Never:**
- No migration, no new column, no UI (4.4-T2), no link fields (4.6/4.7), no Revise (4.11), no Job status check (a Canceled Job's Estimate is Canceled, so `not_draft` covers it).
- Do not stage `.claude/`, push or commit; the developer makes the commits.

**Decisions:**
- Test-first (design note): write the failing tests with only the stubs needed to compile, run them to show they fail, then HALT for the developer to commit (a). Then write the code for commit (b).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Edit Draft | valid items, current `version` | `200`, new items, totals by current Settings, `version` + 1 | N/A |
| Settings changed | Draft saved at 8.25%, Settings now 9% | Edit gives 9%; an Approved Estimate keeps its rate | N/A |
| No Taxable item | edit to untaxed items | `tax`, `taxName`, `taxRate` null, total = subtotal | N/A |
| Stale version | older `version` | `409 resource.changed_elsewhere` | not saved |
| Not a Draft | Approved, Not approved, Canceled | `400 estimate.not_draft` on `id` (Edit and Delete) | not saved |
| Bad items | none / over 20 / bad fields | `items_required` / `too_many_items` / item errors | not saved, old items kept |
| Taxable, rate 0 | valid fields, Settings rate 0 | `400 estimate.tax_rate_required` on `items` | not saved |
| Not found | missing, deleted, other Provider's | `404` same body | N/A |
| No token | none | `401` | N/A |
| Delete Draft | current `version` | `204`; Line items gone; Job `estimate` null | N/A |
| Create again | after delete | `POST` allowed; number E-0002 | N/A |
| Concurrent save | version changes between load and save | `409` | tracked Estimate forgotten |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Estimates/Estimate.cs` -- `Create` (lines ~84-162) and `GuardItem`: extract the shared private method; add `Update`, `GuardDraft`. Reuse `EstimateRules` unchanged. Follow `Job.GuardDelete` / `JobRuleException` for the rule exception (new rule type or enum for `not_draft`).
- `src/server/ServiceProvider.Application/Estimates/` -- new `UpdateEstimate/` and `DeleteEstimate/` (command, handler, result, status); `EstimateErrorCodes.cs` (`NotDraft = "estimate.not_draft"`); `EstimateValidator.ValidateItems` / `ValidateTaxRate` reused; `CreateEstimateCommandHandler.ToLineItem` moves to a shared place (e.g. `EstimateChange`), as `JobChange` does. Patterns: `Jobs/UpdateJob`, `Jobs/DeleteJob`, `JobChange.cs`.
- `IEstimateRepository.cs`, `Infrastructure/Persistence/EstimateRepository.cs` -- add `FindAsync` (Include Items) and `Remove`; `EstimateSaveResult.ChangedElsewhere` already exists for the Provider token; the `Estimate.Version` token raises `DbUpdateConcurrencyException`, caught the same way. The Estimate's FK to the Job is `Restrict`; Job tracks `Estimate`, so Remove must leave the Job's `estimate` null after save.
- `src/server/ServiceProvider.Api/Controllers/EstimatesController.cs`, `Dto/` (new `UpdateEstimateRequest` with `[JsonRequired]` strict `Version`, modeled on `UpdateJobRequest`), `Errors/ErrorCodes.cs` (`EstimateNotDraft`), `Errors/EstimateLimitsSchemaTransformer.cs` (check if it must cover the new request). `JobsController` PUT/DELETE are the pattern.
- `src/client/src/app/api/error-messages.ts` and `.spec.ts`; regenerate with `npm run api:generate`; `openapi.json` rewritten by `dotnet build -c Release`.
- Tests: `Domain.Tests/Estimates/EstimateTests.cs`; new `Application.Tests/Estimates/UpdateEstimate/` and `DeleteEstimate/`; `Api.Tests/Controllers/JobsControllerTests.Estimates.cs` (or a new partial `EditDelete`), `Errors/ErrorCodesTests.cs`; `Infrastructure.Tests/Persistence/EstimateRepositoryTests.cs` (Remove deletes items on real SQL Server).
- `.claude/rules/server.md` is updated after the build per CLAUDE.md flow, not here.

## Tasks & Acceptance

**Execution:**
- [x] Tests listed in the Code Map -- failing tests for every matrix row, `GuardDraft`, items replaced with refusal keeping old items, number not reused, isolation, repository Remove -- tests first; HALT for commit (a)
- [x] `Estimate.cs` -- shared private method, `Update`, `GuardDraft`
- [x] `EstimateErrorCodes.cs`, shared change helper, `UpdateEstimate/`, `DeleteEstimate/` handlers -- order of checks, mapping of the Domain rule
- [x] `IEstimateRepository.cs`, `EstimateRepository.cs` -- `FindAsync`, `Remove`, stale-version save result
- [x] `EstimatesController.cs`, `UpdateEstimateRequest.cs`, `ErrorCodes.cs`, `openapi.json`, `npm run api:generate`, `error-messages.ts` -- publish

**Acceptance Criteria:**
- Given the code, when `dotnet format --verify-no-changes`, `dotnet build -c Release`, `dotnet test -c Release` and `npm run check` run, then all pass (the known red `Europe/Kyiv` tests and `npm audit` aside) and `openapi.json` and `src/app/api/generated` have no uncommitted diff after regeneration.
- Given no migration is added, when the model is compared, then there are no pending model changes.

## Implementation Notes

- Tests (commit a) and code (commit b) were built in two passes, as the Decision says.
- `UpdateEstimateCommandHandlerTests.NewEstimate()` now uses `_provider.Id` for the Customer and Job (it used the user id, so `Estimate.Create` threw).
- Two Job delete tests in `JobsControllerTests.EditDelete.cs` now sign up with a tax rate (needed since 4.3-T1).
- Known red, not from this change: `Europe/Kyiv` tests (Domain, Api) and the client specs that lack `total`/`subtotal` (left by 4.3-T1, `npm run check` fails on them).

## Review Triage Log

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| No test of the `PUT` request size limit (gap) | medium | patch | Only the create test starts Kestrel; deleting `[RequestSizeLimit]` on `PutAsync` breaks no test. |
| Saved edit then read-back null gives 404 (edge, blind) | false | rejected | Same rule as `JobChange`: the answer is what the next read gives; design note risk 3. |
| Settings changed between Provider load and save (edge) | false | rejected | Design note risk 2/decision: Edit takes the Settings at that moment; Provider `Version` is deliberately not raised. |
| Items not loaded in `Update` (edge) | false | rejected | `EstimateRepository.FindAsync` includes Items; repository test pins it. |
| Delete FK error gives 500 (edge) | false | rejected | Same pattern as `JobRepository.Remove`; Remove test on real SQL Server and the Api delete test pass. |
| `Prepare` computes Today and may throw on invalid time zone in `Update` (edge, blind) | low | rejected | A Provider's time zone is always valid; fix adds branches for no reachable harm. |
| `AlreadyExists` mapped to `ChangedElsewhere` in Update (blind) | low | rejected | Unreachable for an edit; harmless mapping. |
| No Job `Version` raise (blind) | false | rejected | Design note decision: an Estimate never raises the Job's version. |
| Job closed, Draft Estimate still editable (blind) | false | rejected | A Canceled Job has a Canceled Estimate; Completed arrives only in Epic 8. |
| `not_draft` text says "changed" for delete (blind) | low | rejected | Text is set in the design note and is already a BA question in its section 7. |
| Over-built `EstimateRule` type (blind) | low | rejected | Mirrors `JobRule`; no named harm. |
| Stale "A new Estimate" in error-code docs (blind) | low | rejected | Cosmetic. |
| Long remarks on actions (blind) | false | rejected | Same one-line style as the other actions, required by the openapi note. |
| No-op edit bumps Version (blind) | false | rejected | Design: Edit always raises `Version` by 1. |
| Missing stale+not-draft order and delete-409 tests (blind) | false | rejected | Handler tests cover the order; Api tests cover 409 for both. |
| Job tests switched to `SignUpWithTaxAsync` unexplained (blind) | false | rejected | Needed since 4.3-T1 (Taxable item needs a rate). |
| Spec tasks unchecked, stale Code Map line (blind) | false | rejected | Bookkeeping, done at the end of the build. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: succeeds; `openapi.json` lists `estimate.not_draft`, `PUT` and `DELETE`
- `dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker needed)
- `cd src/client && npm run api:generate && npm run check` -- expected: passes
