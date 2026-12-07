---
title: '4.3-T1 Tax and totals on the Estimate (server)'
type: 'feature'
created: '2026-12-02'
status: 'done'
baseline_commit: '239eaf37103052dfcb6d046553273b5b1f645245'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic4/story3/design-note-tax-and-totals-on-the-estimate.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** An Estimate stores no tax and no totals. `GET /api/jobs/{id}` shows only a subtotal, and the Provider's Tax settings are not used when an Estimate is saved (issue #380).

**Approach:** Follow the approved design note. `Estimate.Create` copies the Provider's tax name and rate and works out Subtotal, Tax and Total in the Domain (`EstimateRules`); five stored columns; the Job summary returns `total` instead of `subtotal`; new code `estimate.tax_rate_required`. Tests first.

## Boundaries & Constraints

**Always:**
- Check order stays: `404`, `job.locked`, `job.completed_locked`, `409`, `items_required`, `too_many_items`, item fields. Then, only when item fields are valid, a Taxable item and rate 0 (not set up, or 0%) gives `400 validation.failed` with `estimate.tax_rate_required` on `items`; nothing saved, no number used. No Taxable item and rate 0 saves as usual.
- In `decimal`: Subtotal = sum(quantity × unit price); Tax = rate ÷ 100 × sum of Taxable lines, `MidpointRounding.AwayFromZero` to the cent; Total = Subtotal + Tax. No Taxable item: `tax`, `taxName`, `taxRate` null, Total = Subtotal, even when a rate is set. A rate without a name gives `taxName` null.
- `GET` returns stored values, never a recalculation. `GET /api/jobs/{id}` returns `estimate.total`, `estimate.subtotal` removed.
- Money columns `decimal(13,2)` (not 11,2). One migration adds the five columns with a default, backfills `Subtotal`/`Total` from `EstimateLineItems` (tax null), then drops the default; `Subtotal` and `Total` NOT NULL.
- The Domain guards a Taxable item with rate 0 (`ArgumentException`, no number taken). Text: "Set up your tax rate in Settings."; code published in `ErrorCodes`, DTO docs, `openapi.json`, regenerated client, one text in `error-messages.ts`.

**Never:**
- No form, tax line, pop-up (4.3-T2), Edit/Save (4.4) or Customer page (4.6/4.7). No request fields for tax. No other behavior change.
- Do not stage `.claude/`, push or commit; the developer makes both commits.

**Decisions:**
- Test-first (design note): write the failing tests with only the stubs needed to compile, run them to show they fail, then HALT for the developer to commit (a). Then write the code for commit (b).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| All Taxable | rate 8.875, name "Sales tax" | `201`; tax rounded half-up; total = subtotal + tax | N/A |
| Some Taxable | mixed items | tax on Taxable lines only | N/A |
| None Taxable | rate set or 0 | `tax`/`taxName`/`taxRate` null; total = subtotal | N/A |
| Taxable, rate 0 | Settings not set up or 0% | `400` `estimate.tax_rate_required` on `items` | nothing saved, number unused |
| Invalid fields + rate 0 | bad item fields | item field errors only | no tax check |
| Order | Canceled Job / existing Estimate + rate 0 | `job.locked` / `409` | tax check not reached |
| Later Settings change | rate changed after save | `GET` unchanged | N/A |
| Isolation | two Providers, different rates | each Estimate uses its own Provider's rate | N/A |
| Migration | Estimate with items before migration | Subtotal and Total = sum of lines, tax null | N/A |
| Job summary | Job with Estimate | `estimate.total` stored value | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Estimates/EstimateRules.cs` -- add Subtotal, taxable sum and `CalculateTax` (`MidpointRounding.AwayFromZero`).
- `src/server/ServiceProvider.Domain/Estimates/Estimate.cs` -- add `TaxName`, `TaxRate`, `Subtotal`, `Tax`, `Total`; `Create` reads `provider.TaxSettings`, guards before `TakeNextEstimateNumber`.
- `src/server/ServiceProvider.Application/Estimates/EstimateErrorCodes.cs`, `EstimateValidator.cs`, `CreateEstimate/CreateEstimateCommandHandler.cs` -- add `TaxRateRequired = "estimate.tax_rate_required"`; handler checks it after the item fields pass (provider already loaded). Keep the existing handler `<summary>` order list current.
- `src/server/ServiceProvider.Application/Estimates/EstimateDetails.cs`, `EstimateSummary.cs` -- five values; `Total` replaces `Subtotal`.
- `src/server/ServiceProvider.Infrastructure/Persistence/Configurations/EstimateConfiguration.cs`, `EstimateReader.cs`, `JobRepository.cs` -- five columns `decimal(13,2)`; reader and `JobRepository` (line ~40, now sums items) read stored values. Migration via `dotnet-ef migrations add` (command in server.md), edited for default + backfill.
- `src/server/ServiceProvider.Api/Errors/ErrorCodes.cs`, `Dto/EstimateResponse.cs`, `Dto/EstimateSummaryResponse.cs`, `Dto/JobResponse.cs`, `Errors/EstimateLimitsSchemaTransformer.cs` -- code, DTOs, docs. `ErrorCodes.All` feeds OpenAPI enums.
- `src/client/src/app/api/error-messages.ts` and `.spec.ts` -- one text; regenerate with `npm run api:generate`.
- Tests: `tests/ServiceProvider.Domain.Tests/Estimates/EstimateRulesTests.cs`, `EstimateTests.cs`; `tests/ServiceProvider.Application.Tests/Estimates/EstimateValidatorTests.cs`, `CreateEstimate/CreateEstimateCommandHandlerTests.cs`, `GetEstimate/GetEstimateQueryHandlerTests.cs`, `Jobs/GetJob/GetJobQueryHandlerTests.cs`; `tests/ServiceProvider.Api.Tests/Controllers/JobsControllerTests.Estimates.cs`, `Errors/ErrorCodesTests.cs`; `tests/ServiceProvider.Infrastructure.Tests/Persistence/EstimateRepositoryTests.cs` and a new migration test modeled on `AddEstimateLineItemQuantityCheckMigrationTests.cs`.
- Rules docs (`.claude/rules/server.md`) are updated after the build in the CLAUDE.md flow, not here.

## Tasks & Acceptance

**Execution:**
- [x] Tests listed in the Code Map -- failing tests for every matrix row, rounding cases, published code and text -- tests first; HALT for commit (a)
- [x] `EstimateRules.cs`, `Estimate.cs` -- money rules, stored values, Domain guard
- [x] `EstimateErrorCodes.cs`, `CreateEstimateCommandHandler.cs`, `EstimateDetails.cs`, `EstimateSummary.cs` -- tax check, values
- [x] `EstimateConfiguration.cs`, migration, `EstimateReader.cs`, `JobRepository.cs` -- columns, backfill, readers
- [x] `ErrorCodes.cs`, DTOs, `openapi.json` (Release build), `npm run api:generate`, `error-messages.ts` -- publish

**Acceptance Criteria:**
- Given the code, when `dotnet format --verify-no-changes`, `dotnet build -c Release`, `dotnet test -c Release` and `npm run check` run, then all pass and `openapi.json` and `src/app/api/generated` have no uncommitted diff after regeneration.
- Given the new migration, when the model is compared, then there are no pending model changes.

## Implementation Notes

- The developer asked (2026-12-02) to build tests and code in one pass, so there is no separate failing-tests commit (a); the Decision above was relaxed by the developer.
- Review items added: once-on-the-sum rounding test, $0 Taxable item cases, null item in the validator, shared `EstimateRules.IsTaxRateMissing`, Down and large-backfill migration tests.
- `AddEstimatesMigrationTests` and `AddEstimateLineItemQuantityCheckMigrationTests` now insert `Subtotal` and `Total` (NOT NULL).
- Known red, not from this change: `Europe/Kyiv` time-zone tests (Domain, Api) and `npm audit` (`cross-spawn`), both red on the baseline too.

## Spec Change Log

## Review Triage Log

| Finding | Verdict | Route | Evidence |
|---|---|---|---|
| Backfill overflows decimal(13,2) for legacy items over the limits (edge) | low | rejected | Domain and the quantity CHECK keep a saved sum under about 20 billion; only hand-written rows could overflow, and the fix adds SQL guards. |
| Legacy Estimates with Taxable items keep null tax (edge, blind) | false | rejected | Design note decision B: old Estimates were saved without tax, so null tax is exact; the migration comment says so. |
| Rate with no tax name stores null name (edge) | false | rejected | Design note risk 6; `TaxSettings.Create` requires a name above 0%, the Domain handles the rest and a test pins it. |
| `subtotal` removed from the Job summary breaks stale consumers (edge, blind) | false | rejected | Design note risk 1; the gap reviewer found no client reader, and the service worker caches app files, not API answers. |
| Overflow if limits are loosened later (edge) | false | rejected | Not reachable today; a new limit changes `EstimateRules` and its tests. |
| No DB CHECK on Total = Subtotal + Tax, nor on Tax/TaxRate pairing (blind) | low | rejected | The developer ruled out total CHECKs this build; adds complexity for a state the Domain cannot produce. |
| Error text offers one way out, same text for 0% and not set up (blind) | low | rejected | Text and one code are set in the design note; the 0% question is already a BA question in its section 7. |
| Tax rule duplicated in validator and Domain (blind) | false | rejected | Both call `EstimateRules.IsTaxRateMissing`. |
| `Create` computes the taxable sum before the check; passes over items (blind) | low | rejected | Cosmetic; no wrong result. |
| Test brittleness: reflection for NamelessTax, dead async helper, double InlineData, repeated largest-total case (blind) | low | rejected | Same patterns as neighbouring tests; no named failure. |
| No tests for rate above 100%, concurrency with Settings edits (blind) | false | rejected | `TaxSettings.Create` already refuses such rates; no concurrency path was shown. |
| Migration test hard-codes the previous migration; no Up-Down-Up (blind) | low | rejected | Same pattern as the other migration tests. |
| Rules, structure and generated files not in diff (blind) | false / defer | defer | Generated files were left out of the review diff on purpose and are changed in the tree; rules docs are CLAUDE.md flow step 6. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes` -- expected: no changes
- `dotnet build ServiceProvider.slnx -c Release` -- expected: succeeds; `openapi.json` lists `estimate.tax_rate_required`
- `dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker needed)
- `cd src/client && npm run api:generate && npm run check` -- expected: passes
