---
title: '1.7-T4 Add the company email field and lower the logo limit to 1 MB'
type: 'feature'
created: '2026-11-13'
status: 'done'
baseline_commit: '0a0aa438290d5aeb41e695cb7a58fe10355b5f36'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story7/design-note-company-email-field.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The Company profile has no business email for Documents (issue #102), and the logo limit (2 MB) is higher than the client wants.

**Approach:** Implement the approved design note (choices A.A, B.A, C.A): an optional `Provider.ProfileEmail` (≤ 254), copied from the sign-up email at sign-up and by the migration, edited through `PUT /api/providers/{id}`; and `LogoRules.MaxBytes` becomes 1 MB. Server and contract only.

## Boundaries & Constraints

**Always:**
- `ProfileEmail` is `string?`, `nvarchar(254)` null. `CompanyProfileRules.EmailMaxLength = 254`. Stored trimmed, as typed (no case change). It never falls back to the sign-in email: `null` means no profile email.
- `Provider.Create(userId, utcNow, timeZoneId, profileEmail = null)` and `UpdateProfile(name, phones, address, email)` (required parameter, raises `Version`). The Domain guards only length (`ArgumentException`); empty or whitespace → `null`.
- Validator, before loading: trim; empty → no email; over 254 → `profile.too_long`; otherwise `EmailAddressRules` (stays internal; no move) → new `profile.email_invalid`. Both on field `email`, together with the other field errors in one `400`.
- `PUT` is the whole profile: a missing or empty `email` clears it, like `address`.
- Sign-up passes the validated email to `Create` only if it is ≤ 254 characters (the sign-in limit is 256); a longer one leaves the profile email `null`. Sign-up must not fail on it.
- Migration `AddProviderProfileEmail`: add the column, then once `UPDATE p SET ProfileEmail = u.Email FROM Providers p JOIN AspNetUsers u ON u.Id = p.UserId WHERE LEN(u.Email) <= 254`. `Version` is not raised. `Down` drops the column.
- `email` is in `UpdateProfileRequest` and `ProviderProfileResponse` and in every profile answer (GET, onboarding, PUT, logo PUT and DELETE).
- `profile.email_invalid` is in `ProfileErrorCodes`, referenced from Api `ErrorCodes`, with its text in `error-messages.ts`: "Enter an email like name@example.com." (the text from the Company profile design). Too-long reuses `profile.too_long`.
- `LogoRules.MaxBytes = 1 * 1024 * 1024`; the request size limit follows it. Every "2 MB" in code, doc comments, texts, specs, READMEs and tests becomes "1 MB" (`error-messages.ts`, its spec, `README.md`, `src/server/README.md`, `UploadLogoRequest`, `ErrorCodes`, `ProfileErrorCodes`, `LogoUploadRateLimitSettings`, `RateLimitingExtensions`, `ProvidersController`). Logos already stored stay and work.
- The email is never written to logs.
- `openapi.json` and `generated/` are regenerated, never hand-edited. XML `<remarks>` stay on one line.

**Never:**
- The screen (1.7-T2), Reply-To, sender address, notifications, email verification.
- Moving `EmailAddressRules` to the Domain; touching sign-up, resend or password-reset validation.
- A fallback to the sign-in email on read; raising `Version` in the migration; a data migration for stored logos.
- `IgnoreQueryFilters`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Sign-up | valid email ≤ 254 | Provider created with `ProfileEmail` = that email; `GET` shows it | N/A |
| Sign-up, long | 255–256 character email | account created, profile `email` `null` | no failure |
| Edit, set | `email` `" a@b.com "` | saved as `a@b.com`, `version` + 1, `200` | N/A |
| Edit, clear | `email` missing, `null`, `""` or spaces | `email` `null`, `version` + 1 | N/A |
| Bad format | `"abc"`, `"a b@c.com"`, `"Name <a@b.com>"` | `400`, `email` → `profile.email_invalid`, nothing loaded | with the other field errors |
| Length | 254 characters valid / 255 | saved / `400`, `email` → `profile.too_long` | N/A |
| Stale version | old `version` | `409 resource.changed_elsewhere` | N/A |
| Foreign id | another Provider's id | `404 resource.not_found` | N/A |
| Migration | Provider with a ≤ 254 sign-in email | `ProfileEmail` = that email, `Version` unchanged | N/A |
| Migration, long | 255–256 character sign-in email | `ProfileEmail` `null` | N/A |
| Logo, limit | exactly 1 MB / 1 MB + 1 byte | accepted / `400` `profile.logo_too_large` | N/A |

</frozen-after-approval>

## Code Map

Server paths are under `src/server/`; "SP." means `ServiceProvider.`.
- `SP.Domain/Providers/Provider.cs`, `CompanyProfileRules.cs`: add `ProfileEmail`, `EmailMaxLength`, a `GuardEmail` like `GuardAddress`; `Create` (l.63) and `UpdateProfile` (l.129) signatures. Tests: `tests/SP.Domain.Tests/Providers/ProviderTests.cs` (28 call sites of `Create`/`UpdateProfile`), `CompanyProfileRulesTests.cs`.
- `SP.Application/Providers/CompanyProfileValidator.cs`: `ValidateUpdate` gets `email`, new `EmailField`, `ValidateEmail` (uses `Auth.EmailAddressRules`, internal, same assembly). `ProfileErrorCodes.cs`: `EmailInvalid`. Tests: `CompanyProfileValidatorTests.cs` (17 calls).
- `SP.Application/Providers/UpdateProfile/UpdateProfileCommand.cs` and `…Handler.cs` (l.16, l.33); `GetProvider/ProviderProfile.cs` (add `ProfileEmail`-backed `Email` to the record and `From`; `ProviderReader` and all handlers go through `FromAsync`, so no change there); `LogoRules.cs`. Tests: `UpdateProfileCommandHandlerTests` (12), `GetProviderQueryHandlerTests`, `CompleteOnboardingCommandHandlerTests`, `RemoveLogoCommandHandlerTests`, `UploadLogoCommandHandlerTests` (l.148 hard-codes 2 MB + 1).
- `SP.Application/Auth/SignUp/SignUpCommandHandler.cs` (l.55): pass the email if `Length <= CompanyProfileRules.EmailMaxLength`. Test: `tests/SP.Application.Tests/Auth/SignUp/SignUpCommandHandlerTests.cs`.
- `SP.Infrastructure/Persistence/Configurations/ProviderConfiguration.cs`: `HasMaxLength(CompanyProfileRules.EmailMaxLength)`. Migration `AddProviderProfileEmail` after `20261112175121_AddProviderLogo`: generate with the `dotnet-ef` command in `src/server/README.md` (~l.109-118), then add the `Sql(...)` backfill; update the model snapshot. Copy the test pattern of `Migrations/AddProviderLogoMigrationTests.cs` (own database, `MigrateAsync(previous)`, SQL insert, then `MigrateAsync()`); also touched by signature changes: `ProviderRepositoryTests` (8), `ProviderIsolationTests`, `AccountServiceTests`, `AccountServicePasswordResetTests`, `AddCompanyProfileMigrationTests`.
- `SP.Api/Dto/UpdateProfileRequest.cs`, `ProviderProfileResponse.cs` (+ `From`), `UploadLogoRequest.cs`; `Controllers/ProvidersController.cs` (l.26-27, l.96, l.103); `Errors/ErrorCodes.cs` (l.58-85: `EmailInvalid`, l.84 text); `Configuration/LogoUploadRateLimitSettings.cs`, `Extensions/RateLimitingExtensions.cs` (comments). Tests: `ProvidersControllerTests`, `ProviderLogoTests.cs` (l.28 `MaxBytes` copy, l.131, l.194, l.226), `ErrorCodesTests`, `InvalidModelStateResponseTests`. Build rewrites `openapi.json`; then `npm run api:generate` in `src/client`.
- `src/client/src/app/api/error-messages.ts` (l.49-51: add the new text, "2 MB" → "1 MB") and `.spec.ts` (l.71); `jobs-page.spec.ts` builds a profile and needs `email`.
- `README.md` l.49, `src/server/README.md` l.54: "2 MB" → "1 MB". Do not edit the 1.7-T1 spec or design notes (history).

## Tasks & Acceptance

**Execution:**
- [x] Domain (`Provider`, `CompanyProfileRules`) and Application (validator, codes, command, handler, `ProviderProfile`, sign-up, `LogoRules`) with their unit tests: every matrix row at the right layer.
- [x] Infrastructure: EF mapping, migration `AddProviderProfileEmail` with backfill, snapshot, migration test (existing Provider gets its email, a 255-character one stays empty, `Version` unchanged, then can save and clear it).
- [x] Api: DTOs, `ErrorCodes`, controller, doc comments; integration tests (sign-up then `GET`; `PUT` set and clear; `400` `profile.email_invalid` and `profile.too_long` with another field error; logo of exactly 1 MB accepted, 1 MB + 1 byte refused; isolation `404`, `409` stay covered).
- [x] Contract: `openapi.json`, the generated client, `error-messages.ts` and its spec, client specs that build a profile.
- [x] Text sweep: every "2 MB" about the logo is "1 MB" in the places listed above; check nothing logs the profile records.

**Acceptance Criteria:**
- Given a new sign-up, when the profile is read, then `email` is the sign-up email and the sign-in email is unchanged.
- Given a saved email, when `PUT` is sent without `email`, then `GET` returns `null`.
- Given the CI checks, when run, then every command passes, `openapi.json` and `generated/` are committed, and a search for "2 MB" finds no logo text.

## Implementation Notes

- **Code name:** the Api constant is `ErrorCodes.ProfileEmailInvalid`, because `ErrorCodes.EmailInvalid` already exists for sign-in (`auth.email_invalid`); the string is `profile.email_invalid`.
- **Migration:** `20261113132338_AddProviderProfileEmail` (column + one-time backfill, `Version` not raised). Test: `AddProviderProfileEmailMigrationTests`.
- **Text:** "Enter an email like name@example.com." (from the Company profile design, option B).
- **Verified (re-run here, after the second review):** `dotnet format --verify-no-changes` clean; Release build 0 warnings, 0 errors, `openapi.json` unchanged by the build; vulnerable-package check clean; Domain 132, Application 314, Architecture 8, Infrastructure 257 (+1 skipped), Api 307 (+4 skipped, 1 baseline failure: `Each_Provider_reads_its_own_profile`, time zone on Windows); client `npm run check` passes.
- **Known gaps (accepted in the design note):** no client sends `email` yet, so a `PUT` from the old client would clear it (1.7-T2 adds the field); a 255–256 character sign-in email leaves the profile email empty.

## Spec Change Log

- **2026-11-13, human request after the commit (`3e5d13b`): check the build against the design canvas (Company profile, option B).**
  - Triggered by: the design gives the invalid-email text "Enter an email like name@example.com." (the same as sign-up); the spec and the client had "Enter a valid email address, like name@example.com.".
  - Amended: the text in the frozen block (Always), `error-messages.ts` and its spec. Known-bad state avoided: two different texts for the same mistake and a UX-written text that the screen then contradicts.
  - KEEP: the code `profile.email_invalid` and the reuse of `profile.too_long` for a too-long email (the design has no separate text for it).
  - Not changed, for the human to decide: the design's logo hint still says "JPG or PNG, up to 2 MB" (all Company profile boards); the server limit is now 1 MB. 1.7-T2 must show 1 MB, so the design needs the same update.

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap; the review diff left out `openapi.json`, `generated/`, `*.Designer.cs` and the model snapshot). Findings that several layers filed are one row.

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 1 | Blind and edge: a `PUT` without `email` clears the copied email, and no client sends it yet | low | rejected | Real but accepted: design note choice B.A and risk 3, frozen "missing or empty `email` clears it". No code in `src/client` calls `PUT /api/providers/{id}` (grep), so nothing erases it before 1.7-T2. The fix (required field or a flag) contradicts the frozen intent. |
| 2 | Blind: `openapi.json`, `api-client.ts`, the snapshot and the migration `.Designer.cs` are not in the patch | false | rejected | Left out of the review diff on purpose. All are in the tree: `git status` lists the first three as modified or new, and `20261113132338_AddProviderProfileEmail.Designer.cs` exists; the migration ran in the Infrastructure tests. |
| 3 | Blind: the logo limit change is mixed into the email task | false | rejected | The user's request and the frozen intent include "Make logo size up to 1MB"; the split was offered and declined. |
| 4 | Blind: `ProviderLogoTests` keeps its own `MaxBytes`; `1 *` is noise; "1 MB" is hard-coded in the client text and spec | low | rejected | The private copy existed before this change; the client texts are the established pattern. No named harm: the end-to-end boundary tests (exactly 1 MB accepted, 1 MB + 1 byte refused) fail loudly if a copy drifts from the limit. |
| 5 | Blind: a 255–256 character sign-in email silently leaves the profile email empty | false | rejected | Frozen rule and design note risk 1; a test pins that sign-up still succeeds. |
| 6 | Blind: the email rule is permissive; the 254-character test address has a 242-character local part; no negative cases for dots or IDN | low | rejected | The frozen intent says reuse `EmailAddressRules` (design note C.A), which is the same rule sign-up uses. Tightening it changes sign-up too. The 254 boundary is the column limit, not an RFC check. |
| 7 | Blind: `address` and `email` are adjacent `string?` parameters, a swap compiles | low | rejected | Real but developer-only, and the fix (a values record) is a refactor of a public signature. Tests assert the saved values by field, so a swap in a test would fail. |
| 8 | Blind: tests could pass when both sides are `null`; the `code` parameter is the same in every row | low | rejected | Every `SignedUpProvider` that is asserted on is built from a real sign-up email (`ProviderLogoTests.cs:668`, `ProvidersControllerTests.cs:582`); the one with a default `null` (`ProviderLogoTests.cs:506`) is a foreign-id test that never reads it. The shared `code` is cosmetic. |
| 9 | Blind: the README puts the email contract in the `GET` row and has no `PUT` row | low | rejected | There was no `PUT /api/providers/{id}` row before this change, so a new table row is outside this task; the missing migration note is row 12. |
| 10 | Blind: `CompanyProfileValidator` imports the Auth namespace | false | rejected | Design note C.A: `EmailAddressRules` stays where it is; moving it was the rejected option. |
| 11 | Blind and edge: the migration test is brittle; no `NULL` email, trailing-space or large-table case; the `UPDATE` is one statement | false | rejected | A `NULL` email gives `LEN` of `NULL`, so it is skipped and `ProfileEmail` stays `null`. Sign-up trims, so stored emails have no trailing space. The target is about 1,500 Providers in year one; one statement is fine. The previous-migration name follows the sibling tests. |
| 12 | Blind (account removal) | false | rejected | `ProfileEmail` is a column of the `Providers` row, which cascades on user delete (`ProviderConfiguration.cs:30`). |
| 13 | Edge: the backfill copies the sign-in email without the profile validator | false | rejected | Sign-up checked it with the same `EmailAddressRules` and stored it trimmed, so it passes the same check later. |
| 14 | Edge: the server README says the email is copied "at sign-up" only | low | patch | Verified at `src/server/README.md:53`: the migration copy for existing Providers was not mentioned. Fixed directly in the README (a documentation-only change). |
| 15 | Verification gap: none found | false | rejected | The layer reported no gaps. |

Pass 2 (a second, external review: adversarial and edge-case lenses, 20 findings; the human chose what to fix). Rows 1-4 were fixed; the rest keep their earlier rows.

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 16 | Backfill `LEN(u.Email) <= 254` counts a surrogate pair as one character on an `_SC` collation, but the column holds 254 UTF-16 units | low | patch | Real: such an email would be cut by the column and stop the deploy. Fixed: `DATALENGTH(u.Email) <= 508`, which also matches the sign-up check (`Length <= 254`). The migration test (254 copied, 255 empty) still passes. |
| 17 | README describes `PUT` and its `400` codes in the `GET` row; no `PUT` row | low | patch | Real, caused by this change. Fixed: a `PUT /api/providers/{id}` row (whole profile, a missing `email` clears it, every `400` code, `409`, `404`); the `GET` row keeps the response shape. |
| 18 | Design note section 7 still has the first wording of `profile.email_invalid` | low | patch | Fixed: section 7 says the design text replaced it, with a pointer to the Spec Change Log. |
| 19 | Format, build and vulnerable-package results were taken from the subagent's report | low | patch | Fixed by running them here (see Implementation Notes). |
| 20 | Backfill publishes the login email without opt-in or `EmailConfirmed`; no trim or empty guard in the backfill | false | rejected | Pre-fill from the sign-up email is the requirement (epic and task); `EmailConfirmed` would contradict it. Sign-in emails have no whitespace and are never empty (`EmailAddressRules`), and `NULL` is skipped. |
| 21 | `PUT` without `email` clears it; email rule is permissive (`a@b`, long local part); `address` and `email` parameters can be swapped; Domain checks length only; Providers uses the Auth rule | low | rejected | Same as rows 1, 6, 7 and 10: accepted in the design note (B.A, C.A) and the frozen intent. Tightening the rule is a separate task because it also changes sign-up. |
| 22 | Tests: `MaxBytes` copy in `ProviderLogoTests`, stored logo over 1 MB on `GET`/`DELETE`, astral and `Down` cases | false | rejected | An independent copy is a deliberate guard of the limit; `LogoRules.MaxBytes` is read only by the upload path, so `GET`/`DELETE` never check size. |
| 23 | Open a design task for "2 MB"; keep a known failing test in a done spec | low | rejected | The 2 MB design hint is recorded in the Spec Change Log for the human; the time zone test fails the same way on the baseline and is a separate task. |

## Design Notes

Alternatives and risks are in the design note (sections 3–5); not redone here. The old 1.7-T1 note (2 MB) is superseded for the limit. Accepted risks: a client opened before the deploy and saved after it clears the copied email (the edit screen does not exist yet); `Down` drops typed emails.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release` -- expected: all pass, `openapi.json` unchanged by a second build (Docker needed). Known baseline failure on Windows: `ProvidersControllerTests.Each_Provider_reads_its_own_profile` (time zone).
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive` -- expected: nothing.
- `cd src/client && npm run api:generate && npm run check` -- expected: pass.
- `git grep -n "2 MB"` outside `docs/` and `_bmad-output/` -- expected: no logo text left.
