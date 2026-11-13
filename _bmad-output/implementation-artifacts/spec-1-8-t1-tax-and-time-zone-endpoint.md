---
title: '1.8-T1 Add the endpoint for editing tax settings and the time zone'
type: 'feature'
created: '2026-11-13'
status: 'done'
baseline_commit: 'f5516fb1878864c0a1b435ca7ec25dcd057d4e22'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story8/design-note-tax-and-time-zone-endpoint.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider cannot set a tax name and rate, and cannot change the time zone detected at sign-up (issue #42, Story 1.8).

**Approach:** Implement the approved design note: a `TaxSettings` value object on `Provider` (EF complex type, two `Providers` columns), a fixed list of US time zones, and `PUT /api/providers/{id}/tax-and-time-zone` with the shared `Version`. `GET` returns `taxName` and `taxRate`. Server only; the P-23 screen is 1.8-T3.

## Boundaries & Constraints

**Always:**
- Validate before loading, all errors at once as `400 validation.failed`:
  - `taxRate` missing → `profile.tax_rate_required`; below 0, above 100, or more than 3 decimal places in value (`8.8750` is fine) → `profile.tax_rate_invalid`. 0 and 100 are allowed.
  - Rate above 0: the name is cleaned like the address (curly quotes, trim, one space per whitespace run), then empty → `profile.tax_name_required`, over 30 → `profile.too_long`, any character other than A–Z, a–z, space and `- . , ' & / ( )` → `profile.tax_name_invalid`.
  - Rate 0: the name is ignored and stored as `null`.
  - `timeZoneId` missing or not in `TimeZoneRules` (exact, ordinal, after trim) → `profile.time_zone_invalid`.
- Fields `taxName`, `taxRate`, `timeZoneId`. Load only through `IProviderRepository` (isolation filter); unknown or foreign id → `404 resource.not_found`.
- `request.version` ≠ saved → `409 resource.changed_elsewhere`; a lost save race (`SaveChangesAsync` false) → the same `409`. Success raises `Version` by 1 and returns the full profile (`ProviderProfile.FromAsync`, so `logoUrl` stays) with `Cache-Control: no-store`.
- Columns `TaxName nvarchar(30) NULL`, `TaxRate decimal(6,3) NOT NULL DEFAULT 0`; new Providers and migrated rows read as rate 0, no name.
- Domain guards throw on the same rules (shared `TaxRules`, `TimeZoneRules`); new codes in `ProfileErrorCodes`, referenced from Api `ErrorCodes`, with texts in `error-messages.ts`.
- `openapi.json` and `generated/` are regenerated, never hand-edited; XML `<remarks>` on one line.
- Decided by the human (2026-11-13), the design note's assumptions until the BA answers: lower-case letters allowed in the tax name; a name sent with 0% is cleared silently; the cross-screen `409` between P-21 and P-23 is accepted.
- Renegotiated by the human during the walkthrough (2026-11-13, answer to the BA question "which time zones"): 11 time zones. `TimeZoneRules` = `America/Puerto_Rico` (Atlantic), `America/New_York`, `America/Chicago`, `America/Denver`, `America/Phoenix` (Arizona, no DST), `America/Los_Angeles`, `America/Anchorage`, `America/Adak` (Hawaii-Aleutian with DST), `Pacific/Honolulu`, `Pacific/Pago_Pago` (Samoa), `Pacific/Guam` (Chamorro). Replaces the earlier 7-zone assumption.

**Never:**
- Client screen or a client time zone list. Changing sign-up's time zone handling. A second version token. `IgnoreQueryFilters`. Applying tax to Documents. The OQ-39 flag.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Save tax | own id, `Sales tax`, 8.875, `America/Chicago`, current version | `200`, values saved, `version` + 1 | N/A |
| Tax-exempt | rate 0 with any name | `200`, `taxName` null, rate 0 | N/A |
| Field errors | rate 101 or 8.8751, name `Tax 2`, zone `Europe/Kyiv` | `400`, one error per field | nothing saved |
| Name missing | rate 5, name blank | `400`, `taxName` → `profile.tax_name_required` | N/A |
| Old version | version below saved | `409 resource.changed_elsewhere` | N/A |
| Foreign or unknown id | valid body | `404 resource.not_found` | N/A |
| No token | any | `401 auth.unauthorized` | N/A |
| Read | fresh account | `taxRate` 0, `taxName` null | N/A |

</frozen-after-approval>

## Code Map

Server paths under `src/server/`; "SP." means `ServiceProvider.`.
- `SP.Domain/Providers/Provider.cs` -- add `TaxSettings` (set to `TaxSettings.None` in `Create`) and `UpdateTaxAndTimeZone(TaxSettings, string)` with `Version++`; guards like `GuardAddress`.
- `SP.Domain/Providers/CompanyProfileRules.cs` -- reuse `Clean`/`CleanAddress`; put tax rules in a new `TaxRules.cs`, the list in `TimeZoneRules.cs`, the value object in `TaxSettings.cs` (EF needs a parameterless private ctor).
- `SP.Application/Providers/UpdateProfile/` -- copy for `UpdateTaxAndTimeZone/` (command with `decimal? TaxRate`, handler with `IFileStorage`, result); validator beside `CompanyProfileValidator.cs`; codes in `ProfileErrorCodes.cs`; register in `SP.Application/DependencyInjection.cs` (line ~46).
- `SP.Application/Providers/GetProvider/ProviderProfile.cs` -- add `TaxName`, `TaxRate` to the record and the private `From`.
- `SP.Infrastructure/Persistence/Configurations/ProviderConfiguration.cs` -- `ComplexProperty` with column names `TaxName`, `TaxRate`, precision (6,3), default 0 like `Version` (`HasDefaultValue(..).ValueGeneratedNever()`). `ProviderReader`/`ProviderRepository` need no change.
- Migration `AddTaxSettings` after `20261112175121_AddProviderLogo` (command in `src/server/README.md` line ~120); test like `tests/SP.Infrastructure.Tests/Persistence/Migrations/AddProviderLogoMigrationTests.cs`.
- `SP.Api/Controllers/ProvidersController.cs` -- `[HttpPut("{id:guid}/tax-and-time-zone", Name = "UpdateTaxAndTimeZone")]`, reuse `ToActionResult`; `Dto/UpdateTaxAndTimeZoneRequest.cs` like `UpdateProfileRequest.cs` (`[JsonNumberHandling(Strict)]` on `decimal? TaxRate` and `int Version`); `Dto/ProviderProfileResponse.cs` + `TaxName`, `TaxRate`; `Errors/ErrorCodes.cs` (lines 58-85).
- Tests: `tests/SP.Domain.Tests/Providers/`, `tests/SP.Application.Tests/Providers/` (copy `UpdateProfile/` handler tests and `CompanyProfileValidatorTests.cs`), `tests/SP.Api.Tests/Controllers/ProvidersControllerTests.cs` (add the route to `No_token_returns_401`, extend `Fresh_account_reads_an_empty_profile` and `AssertOwnProfileAsync`), `tests/SP.Api.Tests/Errors/ErrorCodesTests.cs`.
- `src/client/src/app/api/error-messages.ts` + `.spec.ts` -- texts after the `Profile_*` block.

## Tasks & Acceptance

**Execution:**
- [x] Domain: `TaxRules`, `TimeZoneRules`, `TaxSettings`, `Provider` changes and their tests.
- [x] Application: validator, codes, `UpdateTaxAndTimeZone` use case, `ProviderProfile`, DI, unit tests for every matrix row.
- [x] Infrastructure: complex-type mapping, migration, migration test (existing Provider → rate 0, no name, then a save round-trips 8.875).
- [x] Api: endpoint, request and response DTOs, `ErrorCodes`, integration tests on the container database.
- [x] Contract: `dotnet build` (rewrites `openapi.json`), `npm run api:generate`, texts and spec in `error-messages.ts`.

**Acceptance Criteria:**
- Given Docker Compose, when the endpoint is called with curl for each matrix row, then the answers match and `GET` shows the saved values.
- Given the CI checks, when run, then every command passes and `openapi.json` and `generated/` are committed.

## Implementation Notes

- **Migration:** `20261113171320_AddTaxSettings` (regenerated after the rebase onto `feature/1.8-tax-and-time-zone`, so it follows 1.7-T4's `20261113132338_AddProviderProfileEmail`; first generated as `20261113144846_AddTaxSettings`); the Compose run applied it to the local database and left some `manual.*@example.com` test accounts there.
- **Beyond the Code Map:** `SP.Api/Dto/StrictNumberSchemaTransformer.cs` (registered in `SP.Api/DependencyInjection.cs`): the OpenAPI generator ignored `Strict` on the nullable `decimal? TaxRate` and allowed a numeric string, so NSwag made a separate type. Now the client has `taxRate: number | undefined`; a test checks that `"8.875"` as a string is refused.
- **Rate without trailing zeros:** `TaxRules.Normalize` is used in `TaxSettings.Create` and `ProviderProfile.From`, so `8.500` from the column is answered as `8.5` on PUT and GET.
- **Name checked only when the rate is above 0:** with a missing or invalid rate the name gets no error (the spec's order). A name that is both too long and has a bad character gets both errors, as the address does.
- **Texts to check by UX:** the 5 new texts in `error-messages.ts`.
- **Also touched:** `GetProviderQueryHandlerTests` (two new positional parameters of `ProviderProfile`), the `jobs-page.spec.ts` fixture (new profile fields).
- **Correction to the note above (found in review, row B1):** the validator checks the name whenever `taxRate > 0`, so an invalid rate above 100 (or with a 4th decimal place) also gets name errors; only a missing or negative rate skips the name check. Either way the request is refused.
- **Verified in step 3:** Release build passes and leaves `openapi.json` as committed in the working tree; the covering tests re-run here: Domain 74, Application 50, Infrastructure 20 (container), Api 44 (container), all passed, none skipped. The implementation subagent reported the full suite (Domain 195, Application 332, Architecture 8, Infrastructure 259, Api 309, the Windows baseline failure passing too), `dotnet format`, the vulnerability check, `npm run api:generate` stable, `npm run check` (791 tests) and a curl run of every matrix row in Compose, all passing.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap). The verification-gap layer filed no gaps.

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| E1 | Edge: a JSON `taxRate` with over 28 significant digits is rounded to a valid rate, and `1e-30` underflows to 0 and clears the tax | low | rejected | Real for a hand-crafted request only; P-23 sends the typed value and ignores bad keystrokes. The fix is a custom JSON converter (new complexity). |
| E2 | Edge: a tax name made only of signs (`.`, `-`, `()`) is accepted | low | rejected | Real, and matches the agreed rule (allowed characters only, no "at least one letter"). Adding that rule changes the business rule; unlikely in use. |
| E3 | Edge: the request DTO's `<remarks>` spans four lines | false | rejected | Type-level remarks of the request don't reach `openapi.json` (the phrase count is unchanged from the baseline) and `UpdateProfileRequest` uses the same form; CI's openapi check passes. |
| B1 | Blind: the name is checked for rate 101 but not for rate -1; the Implementation Note says otherwise | low | rejected | Real inconsistency in which errors come back, but the request is refused either way. The wrong note is corrected in Implementation Notes. |
| B2 | Blind: a body without `version` is read as 0 and passes on a fresh profile | low | rejected | Same contract as the existing `UpdateProfileRequest`; the generated client always sends `version`. The fix adds public surface (`required` or `int?` plus a new error). |
| B3 | Blind: the OpenAPI schema has no `enum`, `minimum`/`maximum` or `maxLength` for the new fields | low | rejected | The rules are in the server and the prose; schema constraints are new public surface for a contract the project documents in remarks. |
| B4 | Blind: browser-reported US zones (`America/Detroit`, `America/Indiana/Indianapolis`, `America/Kentucky/Louisville`, `America/Boise`) are stored at sign-up but refused by the edit, so such a Provider must re-pick the zone on P-23 | medium | defer | Real: sign-up stores any valid IANA id (pre-existing), and the agreed list is exact. The remedy (map aliases to the list at sign-up, or preselect on P-23) is outside this endpoint; deferred-work entry added. |
| B5 | Blind: `StrictNumberSchemaTransformer` is in `Dto/`, its two siblings in `Errors/` | low | patch | Verified: `ErrorCodeSchemaTransformer` and `InlineFormFileSchemaTransformer` are in `ServiceProvider.Api/Errors/`. A move; the "no test" part is covered by CI's openapi diff check. |
| B6 | Blind: `AddTaxSettingsMigrationTests` says it runs in a database of its own, but two of its tests use the shared test database | low | patch | Verified at the class summary and `A_rate_with_fewer_decimal_places...`/`The_columns_are...` (they call `GetConnectionStringAsync()` without a new catalog). Shared-database tests with unique data are the project's pattern; only the summary is wrong. |
| B7 | Blind: the column test checks the default with `Contains("0")`, and `ColumnRow.DefaultValue` is non-nullable while `TaxName` has none | low | patch | Verified at lines 138 and 176. Compare the exact stored default; make the field `string?`. |
| B8 | Blind: the client spec's `','`, `'.'` and `not.toContain('number')` checks cannot fail | low | patch | Verified at `error-messages.spec.ts` lines 85-89: the prose already holds a comma and a period, and "number" says nothing about digits. Assert the exact sign list and no digit. |
| B9 | Blind: `TaxSettings.None` is one static instance shared by every new Provider, and EF can write complex-type properties through their setters | low | patch | Latent: no `Reload`/`SetValues` in the code today (`ForgetLoaded` clears the tracker), but a future reload of a new Provider would change `None` for all. A new instance per use is a one-line fix with the same equality. |
| B10 | Blind: only "profile save, then stale tax save" is tested for the cross-screen `409`, not the reverse | low | rejected | The reverse runs the existing `UpdateProfile` handler, whose stale-version `409` is tested, and the tax save raising `Version` is tested. |
| B11 | Blind: rate 100, rate 0.000 and a too-long name are not sent over HTTP | low | rejected | The JSON-to-decimal path is exercised over HTTP by the 101 and 8.8751 rows; the boundaries are covered at validator and domain level. |
| B12 | Blind: the snapshot diff drops the file's trailing newline | low | patch | Verified: the baseline ends with `}\n`, the new file without. Restore it so the diff shows only the complex property. |
| B13 | Blind: a comment in `error-messages.ts` describes P-23 keystroke handling that doesn't exist yet | low | patch | Verified: P-23 is 1.8-T3. Reword as what 1.8-T3 must do. |

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass (Docker needed); a second build leaves `openapi.json` unchanged. Known baseline failure on Windows: `ProvidersControllerTests.Each_Provider_reads_its_own_profile`.
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: nothing.
- `cd src/client && npm run api:generate && npm run check` -- expected: pass.

**Manual checks:**
- Compose with curl: every matrix row; `SELECT TaxName, TaxRate, TimeZoneId, Version FROM Providers` shows the saved row.
