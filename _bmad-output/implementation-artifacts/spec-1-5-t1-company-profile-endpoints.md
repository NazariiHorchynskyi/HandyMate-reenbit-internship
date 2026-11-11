---
title: '1.5-T1 Company profile model and the onboarding, read and edit endpoints'
type: 'feature'
created: '2026-11-10'
status: 'done'
baseline_commit: '3544b454f61ca202300080130d99b631a87976d6'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story5/design-note-company-profile-endpoints.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Provider has no Company profile yet. There's no business name, phones, address or edit-conflict version, no onboarding or edit endpoint, and no `readyToSend` check for later send actions (issue #26).

**Approach:** Implement the approved design note `docs/design/epic1/story5/design-note-company-profile-endpoints.md` as it stands:
- add the profile to `Provider`, with phones in an owned `ProviderPhones` table (`Position`) and an `int Version` concurrency token;
- add `POST /api/providers/{id}/onboarding` and `PUT /api/providers/{id}`, and extend `GET`;
- compute `readyToSend` on the server;
- add a migration, the error codes, the regenerated contract and client, and texts in `error-messages.ts`.

## Boundaries & Constraints

**Always:**
- Load the Provider only through the isolation-filtered `AppDbContext`, so an unknown or another Provider's id → the same `404 resource.not_found`.
- `Cache-Control: no-store` on every answer of the three endpoints.
- Validate before loading, and return all field errors at once as `400 validation.failed` (camelCase field names: `businessName`, `phone`, `phones[i]`, `address`, `address.state`, `address.zip`).
- Rules:
  - trim everything; empty → `null`;
  - business name ≤ 30;
  - 1–5 phones. A phone is normalized: strip spaces, `( ) - .` and a leading `+1`/`1`. 10 digits must remain, area code and exchange start with 2–9, and the 10 digits are stored;
  - each address part is nullable on its own. A part with a value is checked: the sum of the trimmed parts ≤ 100, state is one of the 50 states + DC, ZIP is `12345` or `12345-6789`. `address` in the response is `null` when every part is `null`.
- `Version` starts at 0 and goes up by 1 on every onboarding or edit. A stale `PUT` version and `DbUpdateConcurrencyException` → `409 resource.changed_elsewhere`.
- Onboarding sets the name and replaces or creates the first phone (any further phones stay), with no version check.
- `readyToSend` is a non-empty name and ≥ 1 phone, computed by `Provider.IsReadyToSend`.
- Codes:
  - `profile.phone_required`, `profile.phones_required`, `profile.phone_invalid`, `profile.too_many_phones`, `profile.too_long`, `profile.state_invalid` and `profile.zip_invalid`, defined in Application `ProfileErrorCodes` and referenced from Api `ErrorCodes`;
  - `resource.changed_elsewhere` in Api `ErrorCodes`, with `ApiProblems.Conflict()`.
- Error texts (UI copy):
  - phone_required: "Add your phone number"
  - phones_required: "Add at least one phone number"
  - changed_elsewhere: "This was changed on another device. Reload to see the latest."
- Existing Providers migrate to an empty profile (nullable columns, `Version DEFAULT 0`).
- One-line `<remarks>` on actions.
- `openapi.json` and `generated/` are regenerated, never edited by hand.

**Never:**
- Tax fields, a time zone change, a license number, the logo or the profile email (later stories).
- Client screens (P-02, P-21).
- `IgnoreQueryFilters` in these paths.
- `rowversion`.
- An "address incomplete" rule.
- Loosening the model isolation test beyond "owned type whose owner has the filter".

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Onboarding OK | own id, `{ businessName:"Ace", phone:"(555) 234-5678" }` | `200` profile, `phones:["5552345678"]`, `version` 1, `readyToSend` true | N/A |
| Onboarding, no phone | `phone:""` | `400 validation.failed`, `phone` → `profile.phone_required` | N/A |
| Onboarding, phone only | `businessName:null`, valid phone | `200`, `readyToSend` false | N/A |
| Foreign or unknown id | any endpoint, other Provider's id | `404 resource.not_found`, same body as a random id | N/A |
| No token | any endpoint | `401 auth.unauthorized` | N/A |
| Read, fresh account | own id | `businessName` null, `phones` [], `address` null, `version` 0, `readyToSend` false | N/A |
| Edit OK | full profile, current version | `200`, new version = old + 1, phones in the sent order | N/A |
| Edit, no phones | `phones:[]` | `400`, `phones` → `profile.phones_required` | N/A |
| Edit, field errors | name 31 chars, `phones[1]` "123", state "XX", zip "1234", address sum 101 | `400` with every field error | N/A |
| Edit, partial address | only `city` set | `200`, the other parts `null` | N/A |
| Edit, stale version | version lower than saved | `409 resource.changed_elsewhere` | race at save → same `409` |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Providers/Provider.cs`: add the profile fields and methods. Guards throw `ArgumentException`, like `Create`. New `PostalAddress.cs` (5 nullable parts) and `CompanyProfileRules.cs` (limits, `TryNormalizePhone`, state set, ZIP check) go beside it.
- `src/server/ServiceProvider.Application/Providers/GetProvider/ProviderProfile.cs`, `IProviderReader.cs`: extend the record. It's the read model shared by all three answers.
- `src/server/ServiceProvider.Application/Providers/`: add `CompleteOnboarding/`, `UpdateProfile/` (command, handler, result in the style of `Auth/SignUp/SignUpResult.cs`: `Errors` with code + field), `CompanyProfileValidator.cs`, `ProfileErrorCodes.cs` (like `Auth/AuthErrorCodes.cs`) and `IProviderRepository.cs` (`FindAsync` tracked, `SaveChangesAsync` throws a conflict exception or returns a flag on `DbUpdateConcurrencyException`). Register the handlers in `Application/DependencyInjection.cs`.
- `src/server/ServiceProvider.Infrastructure/Persistence/Configurations/ProviderConfiguration.cs`: `OwnsMany` phones → table `ProviderPhones`, PK `(ProviderId, Position)`, `Number` `varchar(10)`; address as a complex property or `OwnsOne` with column names `Address_*`; `BusinessName` max 30; `Version` `IsConcurrencyToken()`, default 0.
- `src/server/ServiceProvider.Infrastructure/Persistence/ProviderReader.cs`: project the new fields and order the phones by `Position`. Add a new `ProviderRepository.cs` and register both in `Infrastructure/DependencyInjection.cs` (line ~55).
- `src/server/ServiceProvider.Infrastructure/Persistence/ProviderIsolationSaveChangesInterceptor.cs`: `GuardProvider` checks only `Provider` entries. Owned phone entries must pass. They're neither `IProviderOwned` nor `Provider`, so they're skipped today. Keep it that way, or guard them through the owner.
- `src/server/ServiceProvider.Infrastructure/Persistence/Migrations/`: the new `AddCompanyProfile` comes after `20261110114101_AddDataProtectionKeys`. Use the `dotnet-ef` command in `.claude/rules/server.md`.
- `src/server/ServiceProvider.Api/Controllers/ProvidersController.cs`: add `PostOnboardingAsync` and `PutAsync`, following the `GetAsync` pattern (`no-store`, `ApiProblems.ToResult`). The field error mapping follows `AuthController.ToProblem`.
- `src/server/ServiceProvider.Api/Dto/`: extend `ProviderProfileResponse` (+ `AddressDto`), and add new `OnboardingRequest` and `UpdateProfileRequest`.
- `src/server/ServiceProvider.Api/Errors/ErrorCodes.cs`, `ApiProblems.cs`: the new codes, and `Conflict()` → 409.
- `src/server/tests/ServiceProvider.Infrastructure.Tests/Persistence/AppDbContextModelTests.cs`: `FindUnisolatedEntityTypes` must accept owned types whose owner has the filter. Add one test that this doesn't accept an owned type under an unfiltered owner.
- `src/server/tests/ServiceProvider.Api.Tests/Controllers/ProvidersControllerTests.cs`: `AssertOwnProfileAsync` asserts the exact property list, so add the new names. Use `DatabaseFactoryAsync` and `SignUpAsync` for the new tests.
- `src/server/tests/ServiceProvider.Api.Tests/Errors/ErrorCodesTests.cs`: add "every profile code is published", like the auth one.
- `src/server/tests/Shared/SqlServerTestDatabase.cs`: the container. The migration test uses another `InitialCatalog` on the same server: migrate to the previous migration, insert a Provider (and its user) with SQL, then migrate up.
- `src/client/src/app/api/error-messages.ts` (+ `error-messages.spec.ts`): one text per new code. The `Record<ApiProblemDetailsCode,…>` type forces it.

## Tasks & Acceptance

**Execution:**
- [x] Domain `Provider.cs`, `PostalAddress.cs`, `CompanyProfileRules.cs`, plus `tests/ServiceProvider.Domain.Tests/Providers/*`: the model, rules and guards. Tests: the last phone, name and phone limits, normalization, version going up, `IsReadyToSend` for all four name and phone combinations.
- [x] Application validator, handlers, codes, repository port and DI, plus tests in `tests/ServiceProvider.Application.Tests/Providers/`: every validation rule, 404 on not found, 409 on a stale version and on a save conflict.
- [x] Infrastructure configuration, reader, repository, migration, model test change, and a container migration test (an existing Provider becomes an empty profile; phone rows keep their order).
- [x] Api DTOs, controller actions, codes, `Conflict()`. Integration tests for every matrix row on the container database.
- [x] `openapi.json` (`dotnet build`), `npm run api:generate`, `error-messages.ts` and its spec.

**Acceptance Criteria:**
- Given two accounts in Docker Compose, when onboarding, read and edit run through curl, then each Provider sees only their own profile, the other's id answers `404`, and an old version answers `409`.
- Given the Compose database after an edit with three phones, when `ProviderPhones` is queried, then there are three rows with `Position` 0, 1, 2 in the order they were sent.
- Given the full CLAUDE.md check list, when it's run, then every command passes and `openapi.json` and the generated client are committed.

## Implementation Notes

- **Phones:** owned `ProviderPhone` rows, changed in place by `Position`, so a row is never deleted and re-added under the same key. `Provider.Phones` is read through the `_phones` field.
- **Address:** EF Core complex property; each `Address_*` column is `nvarchar(100)`, and only the total is limited (Domain plus validator).
- **Race handling:** `ProviderRepository.SaveChangesAsync` returns false on `DbUpdateConcurrencyException`. It does the same on a `DbUpdateException` (a `ProviderPhones` primary-key clash) when the saved `Version` changed since the load. Either way it clears the tracker.
- **Onboarding retries (deviation, not in the spec):** onboarding reloads and retries up to 3 times on a save conflict, so a double tap never fails. Only when every try fails does it return `409`, so `409` is documented on that endpoint too.
- **Texts beyond the three in the spec:** phone_invalid, too_many_phones, too_long, state_invalid and zip_invalid; these need a UX check. Lower-case state codes ("tx") are refused, not upper-cased.
- **`no-store` gap:** a body that model binding rejects (bad JSON) gets `400 validation.failed` without `no-store`, the same as the existing endpoints.
- **Verified in step 3:**
  - every new Api test (all matrix rows) passed on the Testcontainers SQL Server;
  - Infrastructure repository, migration and model tests passed (27);
  - Domain 80 and Application 172 passed.
  - The subagent also reported `dotnet format`, the Release build, `npm run check` and the manual Compose curl checks passing; its manual run applied the migration to the local Compose database.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap).

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 1 | Verification gap: `ProviderRepository` turning a non-conflict `DbUpdateException` into `false` (so `409`) is untested | medium | patch | Gap pre-verified. No test reaches the `throw;` branch, and the handler tests mock the repository. Fix: a container test that forces a non-conflict save error and asserts it propagates. |
| 2 | Edge and blind: a `PUT` without `version` binds to 0 | low | rejected | No `RespectRequiredConstructorParameters`, so 0 is right. On a saved version above 0 the answer is `409`, and on 0 there's no earlier edit to lose. The generated client always sends `version`. The fix changes the contract and isn't met in everyday use. |
| 3 | Edge and blind: onboarding with an empty name erases a saved name, and can overwrite a newer edit | low | rejected | This is decision D of the approved design note and the frozen intent ("Onboarding sets the name…, with no version check"). P-02 runs only right after sign-up, and the fix adds a branch. |
| 4 | Edge and blind: the same phone can be saved twice | false | rejected | Allowed by the approved design note (section 7, "Assumed allowed"). |
| 5 | Edge and blind: more than 5 phones still checks every entry, so 100k entries give a 100k-item error list | low | patch | Real (`ValidatePhones` loops after `TooManyPhones`). The fix is one `return`. |
| 6 | Edge (twice) and blind: the onboarding docs say "a retry gives the same result, never an error", but each retry raises `version` and 3 colliding saves return `409`; the remarks don't say when `409` happens | medium | patch | Verified in `CompleteOnboardingCommandHandler`, `Provider.CompleteOnboarding` and the controller remarks. The contract doc misleads client developers. Fix: correct the docs and remarks, then regenerate `openapi.json` and the client. |
| 7 | Blind: `UpdateProfile` raises the version when nothing changed | false | rejected | Accepted in design note risk 8. |
| 8 | Edge: a Provider deleted between load and save gives `409`, not `404` | low | rejected | No account deletion exists yet, and the fix adds a branch. |
| 9 | Edge: `Version++` overflow | false | rejected | It needs about 2^31 edits. Even a wrapped value still differs from the read one, so the conflict check keeps working. |
| 10 | Edge and blind: no API-level test for the save-time race or concurrent `PUT`s | low | rejected | The race is covered by the repository tests (`false` on both race shapes) and the handler tests (`false` → `ChangedElsewhere`). The `ChangedElsewhere` → `409` mapping is covered by the stale-version API test. |
| 11 | Edge: the validator test comment says "address sum 101" but the parts add up to 102 | low | patch | Verified at `CompanyProfileValidatorTests.cs:164-165` (90+6+2+4). Fix: street 89. |
| 12 | Blind: lower-case state "tx" is refused | low | rejected | The intent lists no normalization. Users won't type into the API directly (P-21 is a later task), and the fix adds normalization in two layers. |
| 13 | Blind: the owned `ProviderPhone` rows aren't checked by the save interceptor | false | rejected | Phone rows are reachable only through a Provider loaded via the isolation filter, so another Provider's phones can't be tracked. The Code Map allows "keep it that way". |
| 14 | Blind: `Address_State` and `Address_Zip` are `nvarchar(100)` | low | rejected | Matches the design note (columns fit the total). The Domain guards the formats, and no concrete harm is named. |
| 15 | Blind: two new texts have no final period | low | rejected | They're the agreed UI copy, word for word (frozen intent, Story 1.5 and 1.7 acceptance criteria). Changing them means changing the intent. |
| 16 | Blind: `ApiProblems.Conflict()` has a generic name | low | rejected | The frozen intent names `ApiProblems.Conflict()`, so the fix means editing the spec. |
| 17 | Blind: the review diff leaves out generated files | false | rejected | That's how the review diff was staged, not a code defect. `openapi.json` is checked by the CI `git diff --exit-code`, and `npm run check` compiled the generated client. |
| 18 | Blind: API tests missing for too_many_phones, onboarding phone_invalid, a malformed address and an empty body | low | rejected | These rules are unit-tested in the validator. The field error mapping is tested through other codes at API level. Adding tests isn't a direct correction. |

## Design Notes

The alternatives and their reasons are in the design note, sections 3–4. Either the EF Core 10 complex property or `OwnsOne` is fine for the address, as long as the columns are `Address_Street`, `Address_Apartment`, `Address_City`, `Address_State` and `Address_Zip`, all nullable, and "all null" reads back as `address: null`.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release`: everything passes. Docker is needed for the container tests.
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive`: nothing new.
- `cd src/client && npm run api:generate && npm run check && npm audit --audit-level=high`: everything passes.

**Manual checks:**
- Docker Compose with curl or Swagger: the acceptance criteria above, then look at the `Providers` and `ProviderPhones` rows in SQL Server.
