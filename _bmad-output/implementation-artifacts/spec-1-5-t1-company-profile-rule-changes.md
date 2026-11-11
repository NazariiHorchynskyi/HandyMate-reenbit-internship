---
title: '1.5-T1 Company profile rule changes: required name, 2 phones, one-line address'
type: 'feature'
created: '2026-11-11'
status: 'done'
baseline_commit: 'd5b2933d2a6c2b2d6cffe861e893edb8d9df0294'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/docs/design/epic1/story5/design-note-company-profile-endpoints.md'
  - '{project-root}/.claude/rules/server.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The client changed three Company profile rules after 1.5-T1 was built (`d5b2933`, pushed and not merged). The business name is now required, a Provider keeps at most 2 phones, and the address is one line of text with a character rule instead of five US parts.

**Approach:** Apply the updated design note (2026-11-11) to the existing model, endpoints, contract and tests. Rewrite the unmerged `AddCompanyProfile` migration in place. Everything else from `spec-1-5-t1-company-profile-endpoints.md` stays as it is: isolation, `no-store`, the version and its conflicts, phone normalization, onboarding retries, `readyToSend`.

## Boundaries & Constraints

**Always:**
- **Business name:** required on onboarding and on edit. It's trimmed, and empty or whitespace-only gives `profile.business_name_required` on `businessName` ("Add your business name"). The limit stays 30 (`profile.too_long`), with no character rule.
- **Phones:** 1–2 on edit. More than 2 gives `profile.too_many_phones` on `phones`, and the entries aren't checked.
- **Address:** one optional string (`address: string | null` in requests and responses).
  - Cleanup: turn curly quotes `’ ‘` into `'` and `“ ”` into `"` (smart punctuation on phone keyboards), trim, then turn every run of whitespace into one space. Empty after cleanup → `null`, not checked. The cleaned form is what's saved and returned. (Decision 2026-11-11: curly quotes are converted, not refused.)
  - Rules on a non-null address, both reported when both are broken:
    - longer than 100 after cleanup → `profile.too_long` on `address`;
    - any character outside `A–Z a–z 0–9`, space and `. , ' " & / ( ) ! -` → `profile.address_invalid` on `address`.
- **Shared rules:** the cleanup, the character rule and every limit live in `CompanyProfileRules`. The validator and the `Provider` guards both use them.
- **readyToSend:** unchanged (non-empty name and ≥ 1 phone), because skipped and older Providers have no name.
- **Database:** `Providers.BusinessName` stays nullable. One `Address nvarchar(100) NULL` column replaces the five `Address_*` columns.
- **Migration:** `AddCompanyProfile` is regenerated, not followed by a second migration.
- **Codes:**
  - add `profile.business_name_required` and `profile.address_invalid`;
  - remove `profile.state_invalid` and `profile.zip_invalid` from `ProfileErrorCodes`, `ErrorCodes`, `error-messages.ts` and the contract.
- **Texts:**
  - business_name_required: "Add your business name";
  - too_many_phones says 2;
  - address_invalid: the agent writes one, listing the allowed characters, and notes it for a UX check.

**Never:**
- A second migration.
- Keeping `PostalAddress`, `AddressDto`, `ProfileAddressInput` or the state and ZIP code.
- A character rule on the business name.
- Changing the version, conflict, isolation or retry behavior.
- Client screens.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Onboarding OK | `{ businessName:"Ace", phone:"(555) 234-5678" }` | `200`, `readyToSend` true, `version` 1 | N/A |
| Onboarding, no name | `businessName:"  "`, valid phone | `400`, `businessName` → `profile.business_name_required` | N/A |
| Onboarding, nothing | `businessName:null`, `phone:""` | `400` with both `business_name_required` and `phone_required` | N/A |
| Edit OK | name, 2 phones, `address:"  12  Main St, Apt 4 "` | `200`, `address:"12 Main St, Apt 4"`, phones in sent order | N/A |
| Edit, no address | `address:null` or `"   "` | `200`, `address:null` | N/A |
| Edit, 3 phones | 3 valid phones | `400`, `phones` → `profile.too_many_phones` | N/A |
| Edit, field errors | name empty, `phones[1]` "123", address 101 chars containing `#` | `400` with `business_name_required`, `phone_invalid` on `phones[1]`, `too_long` and `address_invalid` on `address` | N/A |
| Edit, non-Latin | `address:"5 Calle Peña"` | `400`, `address` → `profile.address_invalid` | N/A |
| Edit, curly quotes | `address:"12 O’Brien St"` | `200`, `address:"12 O'Brien St"` | N/A |
| Read, fresh account | own id | `businessName` null, `phones` [], `address` null, `version` 0, `readyToSend` false | N/A |
| Unchanged rows | foreign id, no token, stale version | `404` / `401` / `409` as before | N/A |

</frozen-after-approval>

## Code Map

- `src/server/ServiceProvider.Domain/Providers/CompanyProfileRules.cs`:
  - `MaxPhones` → 2;
  - drop the state set, `IsValidState`, `IsValidZip` and `AddressLength`;
  - add `CleanAddress(string?)` (trim, collapse whitespace runs, empty → null) and `IsValidAddressText(string)` (allowed character set);
  - `Clean` stays for the name and phones;
  - update the class summary (it references `PostalAddress`).
- `src/server/ServiceProvider.Domain/Providers/Provider.cs`:
  - `Address` becomes `string?`;
  - `GuardBusinessName` now throws on empty (it's used by both `CompleteOnboarding` and `UpdateProfile`);
  - `UpdateProfile(string businessName, IReadOnlyList<string> phones, string? address)` cleans and guards the address;
  - `IsReadyToSend` is unchanged.
- **Delete:** `src/server/ServiceProvider.Domain/Providers/PostalAddress.cs` and `tests/ServiceProvider.Domain.Tests/Providers/PostalAddressTests.cs`.
- `src/server/ServiceProvider.Application/Providers/CompanyProfileValidator.cs`:
  - `ValidateBusinessName` adds the required check (both entry points);
  - the `address` parameter becomes `string?`;
  - drop `StateField` and `ZipField`.
- **Delete:** `src/server/ServiceProvider.Application/Providers/ProfileAddressInput.cs`.
- `ProfileErrorCodes.cs`: add the two codes and remove the two.
- `UpdateProfile/UpdateProfileCommand.cs` and its handler: the address becomes `string?`.
- `GetProvider/ProviderProfile.cs`: `Address` becomes `string?` (previously null when `PostalAddress.IsEmpty`).
- `src/server/ServiceProvider.Infrastructure/Persistence/Configurations/ProviderConfiguration.cs`: replace the `ComplexProperty` address with `Property(p => p.Address).HasMaxLength(CompanyProfileRules.AddressMaxLength)`, column `Address`.
- **Migration:**
  - delete `Migrations/20261110193743_AddCompanyProfile.cs` and its `.Designer.cs`;
  - restore `AppDbContextModelSnapshot.cs` from `3544b454f61ca202300080130d99b631a87976d6`;
  - run `dotnet ef migrations add AddCompanyProfile` (command in `.claude/rules/server.md`);
  - the previous migration stays `20261110114101_AddDataProtectionKeys`.
- `src/server/ServiceProvider.Api/Dto/`:
  - delete `AddressDto.cs`;
  - `ProviderProfileResponse.Address` and `UpdateProfileRequest.Address` become `string?`;
  - update the `<param>` docs (name required, 1 to 2 phones, address rule);
  - `OnboardingRequest` docs: the name is required.
- `src/server/ServiceProvider.Api/Errors/ErrorCodes.cs`: mirror the code changes.
- `src/server/ServiceProvider.Api/Controllers/ProvidersController.cs`: only the mapping from `AddressDto` changes, plus any remarks that mention the address parts.
- **Tests:**
  - `tests/ServiceProvider.Domain.Tests/Providers/ProviderTests.cs` and `CompanyProfileRulesTests.cs`;
  - `tests/ServiceProvider.Application.Tests/Providers/CompanyProfileValidatorTests.cs`, `CompleteOnboarding/*Tests.cs` and `UpdateProfile/*Tests.cs`;
  - `tests/ServiceProvider.Infrastructure.Tests/Persistence/ProviderRepositoryTests.cs`;
  - `AppDbContextModelTests.cs`: replace `Provider_address_parts_are_nullable_columns_on_Providers` with one test for the single column;
  - `Migrations/AddCompanyProfileMigrationTests.cs`;
  - `tests/ServiceProvider.Api.Tests/Controllers/ProvidersControllerTests.cs`, where `AssertOwnProfileAsync` asserts the property list;
  - `tests/ServiceProvider.Api.Tests/Errors/ErrorCodesTests.cs`.
- **Client:**
  - `src/client/src/app/api/error-messages.ts` and `error-messages.spec.ts`;
  - `generated/` is regenerated only.

## Tasks & Acceptance

**Execution:**
- [x] Domain: `CompanyProfileRules.cs`, `Provider.cs`, delete `PostalAddress.cs`. Tests: required name on both methods, 2-phone limit, address cleanup (ends, double spaces, tabs or newlines, empty → null), each allowed and refused character class, length at 100 and 101, `IsReadyToSend` unchanged.
- [x] Application: validator, codes, command, handler, `ProviderProfile`, delete `ProfileAddressInput.cs`. Tests: every matrix row at validator level, and the handlers with the new shapes.
- [x] Infrastructure: configuration, rewritten migration, the model, repository and migration tests (address round-trip in the cleaned form, phones still in order).
- [x] Api: DTOs, `ErrorCodes`, controller mapping. Integration tests for the matrix rows on the Testcontainers database.
- [x] Contract: `dotnet build` (rewrites `openapi.json`), `npm run api:generate`, `error-messages.ts` and its spec.

**Acceptance Criteria:**
- Given the Compose database recreated with `docker compose down -v`, when onboarding and an edit with 2 phones and an address run through curl, then `Providers.Address` holds the cleaned string and `ProviderPhones` has `Position` 0 and 1.
- Given the generated client, when it's searched, then there's no `AddressDto`, `state_invalid` or `zip_invalid`.
- Given the full CLAUDE.md check list, when it's run, then every command passes.

## Spec Change Log

## Review Triage Log

Pass 1 (blind, edge-case, verification-gap). Verification-gap: no gaps found.

| # | Finding | Verdict | Route | Evidence |
|---|---------|---------|-------|----------|
| 1 | Edge and blind: iOS smart punctuation also makes `–`/`—` from `--` and `…` from `...`, and pasted text can carry zero-width characters. These fail `address_invalid` | low | rejected | Real for those inputs. But a single hyphen and a period stay ASCII on phone keyboards, and `--` or `...` in an address is rare. The frozen intent converts curly quotes only, and widening the cleanup is a new rule. Mentioned to the developer. |
| 2 | Edge and blind: a database that applied the old `20261110193743_AddCompanyProfile` fails on the new ID; the design note says "rewritten in place" | low | patch | Real: the new ID is `20261111122500`, so EF re-adds the columns on an old database. Fixed in design note risk 2, which now names both IDs and the failure, so `down -v` reads as required. |
| 3 | Edge: the generated `address` type is `string \| undefined`, while the server sends `null` | false | rejected | That's how NSwag is set up in this project. `businessName` had the same shape before this change, and the Angular code doesn't use the field yet. |
| 4 | Blind: "a field left out is cleared" in the `UpdateProfileRequest` summary, the PUT remarks and `openapi.json` is no longer true | low | patch | Verified: a left-out name or phone list now gives a field error. Both texts now say a left-out address is cleared, and the contract and client were regenerated. |
| 5 | Blind: the business name isn't cleaned up (inner whitespace, control characters) | low | rejected | The frozen intent says "no character rule" and trim only. CR/LF hazards in later email features belong to those stories. |
| 6 | Blind: the reason given for keeping the name check in `readyToSend` (skipped or older Providers) doesn't hold, because those have no phone either | low | patch | Verified: both methods require name and phone. Reworded in the `IsReadyToSend` summary, the `ProviderTests` comment and the design note ("follows the rule as written"). No logic changed. |
| 7 | Blind: the design note Date is unchanged; the old spec still lists state and ZIP | low | rejected | The design-note template has one Date and no revision field (adding one needs the developer's OK, per the skill). The old spec is a record of finished work, and this spec builds on it through `baseline_commit`. |
| 8 | Blind: the review diff leaves out the Designer, the snapshot, the generated client and the spec | false | rejected | That's how the review diff was staged, not a defect in the code. The Designer and snapshot are checked by `MigrateAsync` in the container tests, the client is compiled by `npm run check`, and the files go into the commit. |
| 9 | Blind: two tests only re-check what the types already enforce; the client test hard-codes the character list | low | rejected | They do no harm, and nothing in the code is wrong. |
| 10 | Blind: the too-many-phones test went from 1,000 entries to 3; there's no cap on the raw address length before cleanup | low | rejected | The 3-entry test still proves entries aren't checked after the limit. The raw body is capped by Kestrel's request size, and the copy is linear. A cap would add a guard. |
| 11 | Blind: the API tests lost "name over 30 → too_long"; the validator lost the valid-first, bad-second index case | false | rejected | `too_long` on the name is covered by the validator and Domain tests, and the API mapping of `too_long` is covered on `address`. The API field-errors test sends `[valid, "123"]` and asserts `phones[1]`. |
| 12 | Blind: the note and the code were revised in one uncommitted batch, against the CLAUDE.md flow | false | rejected | The developer approved the note before any code. The note goes into its own commit when the developer agrees to commit. |
| 13 | Blind: `AddressPunctuation` includes the space; "the ampersand" vs `&`; "English" vs "Latin"; `businessName` is nullable in the contract | low | rejected | Cosmetic. "the ampersand" works around `&amp;` showing up in `openapi.json`. The user-facing text uses plain words on purpose. Nullable request fields are deliberate, so the server returns field errors. |

## Implementation Notes

- **UX check needed:** the `profile.address_invalid` text was written by the agent: "Use only English letters, numbers, spaces and these signs: . , ' \" & / ( ) ! -" (`error-messages.ts`, marked with a comment).
- The regenerated migration is `20261111122500_AddCompanyProfile` (new timestamp); the previous one is still `20261110114101_AddDataProtectionKeys`.
- The `UpdateProfileRequest.Address` OpenAPI description says "the ampersand" instead of `&`, because an XML-escaped `&amp;` reaches `openapi.json` as is.
- **Manual Compose check (done by the orchestrator, after the developer ran `docker compose down -v`):**
  - onboarding without a name gives `business_name_required`;
  - onboarding with a name gives `200`;
  - an edit with 2 phones and `"  12  O’Brien St,\t  Apt 4 "` gives `200`, `address:"12 O'Brien St, Apt 4"`, `version` 2;
  - 3 phones give `too_many_phones`;
  - "5 Calle Peña #4" gives `address_invalid`;
  - an old version gives `409`;
  - another account's id gives `404` on GET, POST and PUT.

  In SQL Server, `Providers` has the cleaned address, `ProviderPhones` has `Position` 0 and 1 in the sent order, and only `20261111122500_AddCompanyProfile` is in the migration history.

## Verification

**Commands:**
- `cd src/server && dotnet format ServiceProvider.slnx --verify-no-changes && dotnet build ServiceProvider.slnx -c Release && dotnet test ServiceProvider.slnx -c Release`: everything passes. Docker is needed.
- `dotnet list ServiceProvider.slnx package --vulnerable --include-transitive`: nothing new.
- `cd src/client && npm run api:generate && npm run check && npm audit --audit-level=high`: everything passes.

**Manual checks:**
- Docker Compose after `docker compose down -v` (the developer allowed deleting the local database for this check): the acceptance criteria above, plus a foreign id → `404` and an old version → `409`.
