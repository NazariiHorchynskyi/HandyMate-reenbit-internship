# Design Note: 1.5-T1. Create the Company profile model and the onboarding, read and edit endpoints
**Task:** [1.5-T1 Create the Company profile model and the onboarding, read and edit endpoints](https://github.com/Reenbit/camp-2026-mmartsinko/issues/26) (Story 1.5: "Minimal onboarding: business name and phone")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-10

## 1. What this touches
The `Provider` gets the Company profile: business name, an ordered list of phones, an optional address (one line of text) and a version number for edit conflicts. Three endpoints use it: onboarding (`POST /api/providers/{id}/onboarding`), read (`GET /api/providers/{id}`, extended) and edit (`PUT /api/providers/{id}`). The server works out `readyToSend` from the saved profile, so later send actions can depend on it. This task covers the server only. The client gets the regenerated API client and texts for the new error codes; the P-02 and P-21 screens are separate tasks.

- **Domain:** `Provider` gets `BusinessName`, `Phones` (ordered), `Address` (`string?`), `Version`, `IsReadyToSend`, and the methods `CompleteOnboarding(name, phone)` and `UpdateProfile(name, phones, address)`. These methods check the rules and raise the version. `CompanyProfileRules` holds the limits, phone normalization, and the address cleanup and allowed characters.
- **Application:** `Providers/CompleteOnboarding/` and `Providers/UpdateProfile/` (command, handler, result), `CompanyProfileValidator` (field codes), `ProfileErrorCodes`, `IProviderRepository` (loads the tracked `Provider` and saves it), and `ProviderProfile` extended.
- **Infrastructure:** `ProviderConfiguration` maps the new fields and a `ProviderPhones` table. `ProviderReader` gets the new fields. A new `ProviderRepository` and the migration `AddCompanyProfile`.
- **Api:** two new actions in `ProvidersController`, `OnboardingRequest`, `UpdateProfileRequest`, an extended `ProviderProfileResponse`, the new codes in `ErrorCodes` and `ApiProblems.Conflict()`.
- **Contract and client:** `openapi.json`, `src/client/src/app/api/generated`, `error-messages.ts`.
- **Tax and time zone:** tax stays at 0% until 1.8-T1; it isn't stored or returned. The time zone stays as set at sign-up. No license number field. The logo comes with 1.7-T3, and the profile email (decision D3 of 2026-11-05) comes with Story 1.7.

## 2. Data flow
**Onboarding:** `POST /api/providers/{id}/onboarding` with `{ businessName, phone }`
1. JwtBearer checks the token, as on every endpoint. Without a valid token the answer is `401 auth.unauthorized`.
2. `CompanyProfileValidator` trims the input. An empty name fails with `profile.business_name_required` on the field `businessName` ("Add your business name"). An empty phone fails with `profile.phone_required` on the field `phone` ("Add your phone number"). A phone that isn't a 10-digit US number fails with `profile.phone_invalid`, and a name over 30 characters with `profile.too_long`. Any error → `400 validation.failed` with all the field errors at once.
3. `IProviderRepository.FindAsync(id)` loads the Provider through the isolation filter. An unknown id or another Provider's id → `404 resource.not_found`.
4. `provider.CompleteOnboarding(name, phone)` sets the business name and makes the phone the first one; any further phones stay. `Version` + 1. The change is saved.
5. `200` with the full profile, including `version` and `readyToSend`, and `Cache-Control: no-store`.

**Skip for now:** the client calls nothing, so the profile stays empty and `readyToSend` stays `false`.

**Read:** `GET /api/providers/{id}`
1. Works as today: `401` without a token, `404 resource.not_found` for an unknown id or another Provider's id, `no-store` on both answers.
2. `ProviderReader` reads the Provider row with its phones, ordered by `Position`.
3. The response adds `businessName` (null when empty), `phones` (string[], in the saved order), `address` (a string, or `null` when there is none), `version` (int) and `readyToSend` (bool). `timeZoneId` and `trialStartedAt` stay.

**Edit:** `PUT /api/providers/{id}` with `{ businessName, phones, address, version }`
1. The validator checks every field and collects the errors:
   - an empty name → `profile.business_name_required` on `businessName` ("Add your business name");
   - a name over 30 characters → `profile.too_long` on `businessName`;
   - no phones → `profile.phones_required` on `phones` ("Add at least one phone number");
   - more than 2 phones → `profile.too_many_phones` on `phones`;
   - a bad phone → `profile.phone_invalid` on `phones[i]`;
   - the address is optional. It's cleaned up first: curly quotes from phone keyboards (`’ ‘ “ ”`) become `'` and `"`, the ends are trimmed and every run of whitespace becomes one space, so `" 12  Main St "` becomes `"12 Main St"`. Empty after cleanup means no address (`null`), which is never checked. An address with a value always gets both rules:
     - over 100 characters after cleanup → `profile.too_long` on `address`;
     - any character other than Latin letters (A–Z, a–z), digits, the space and `. , ' " & / ( ) ! -` → `profile.address_invalid` on `address`.

   Any error → `400 validation.failed` with all the field errors at once.
2. Load through the isolation filter. An unknown id or another Provider's id → `404 resource.not_found`, the same as on read.
3. If `request.version` isn't equal to the saved `Version` → `409 resource.changed_elsewhere` ("This was changed on another device. Reload to see the latest.").
4. `provider.UpdateProfile(...)` replaces the name, the whole phone list (the request's order becomes `Position` 0..n) and the address (saved in its cleaned-up form). `Version` + 1.
5. On save, EF Core adds `WHERE Version = @read` to the update. If another save got in between steps 3 and 5, the update changes no row, EF Core throws `DbUpdateConcurrencyException`, and the handler turns it into the same `409`.
6. `200` with the full profile, including the new `version`, and `no-store`.

**Data written:**
- `Providers`: the new columns `BusinessName` (nvarchar(30), null), `Address` (nvarchar(100), null) and `Version` (int, not null, default 0). `BusinessName` stays nullable in the database: Providers that skipped onboarding, and those that existed before this migration, have no name yet.
- `ProviderPhones`: `ProviderId` (foreign key, cascade delete), `Position` and `Number` (10 digits). The primary key is `(ProviderId, Position)`.
- The migration gives existing Providers `Version` 0, nulls and no phone rows, which is an empty profile.

**Phone normalization:** the server removes spaces, `( ) - .` and a leading `+1` or `1`. Exactly 10 digits must remain, and the area code and exchange can't start with 0 or 1. It stores the 10 digits, so `(555) 234-5678` is saved as `5552345678`. The client formats them for display.

## 3. Alternatives

### A. Where the phones are stored

#### Option A: Child table `ProviderPhones` owned by `Provider` (EF `OwnsMany`), with a `Position` column
- **Pros:**
  - Real rows: the order can be checked in the database, as the task asks, and each number is easy to query later (for example, search by phone).
  - The phones load and save together with the Provider. The Provider's isolation filter covers them, because an owned type can't be queried on its own.
- **Cons:**
  - One more table, and a join on read.
  - `AppDbContextModelTests` lists every entity type without the filter, so this owned type would show up as unisolated. The test has to treat owned types as covered by their owner.

#### Option B: JSON column on `Providers` (EF Core 10 complex collection `ToJson()`)
- **Pros:**
  - No extra table. The order is the array order.
- **Cons:**
  - SQL Server 2022 has no native `json` type, so the array is stored as `nvarchar(max)`. That's harder to check by hand and to query or index later.

#### Option C: `Provider` entity `ProviderPhone : IProviderOwned`
- **Pros:**
  - Uses the generic isolation filter and the save guard as they are, with no change to the model test.
- **Cons:**
  - A phone isn't a business record of its own. It's part of the Provider, so the aggregate would be split for no gain.
  - A duplicate `ProviderId` concurrency token.

### B. Edit-conflict version

#### Option A: `int Version` in the Domain, raised by every profile change, an EF concurrency token
- **Pros:**
  - Domain tests can check it. It shows up in JSON as a plain number. The pre-check in the handler and the database check use the same value.
- **Cons:**
  - Every changing method has to raise it. Only the two profile methods change the Provider today, so this is easy to keep.

#### Option B: SQL Server `rowversion` (`IsRowVersion()`)
- **Pros:**
  - The database raises it on every write, so no code has to remember.
- **Cons:**
  - It's 8 bytes, sent as a base64 string, and the Domain can't see or test it.
  - It also changes on writes that aren't profile edits, such as the Trial or Subscription fields in later epics, which would cause false conflicts on the profile screen.

### C. Where the field rules live

#### Option A: Application validator returns field codes, Domain methods guard the same rules by throwing; one `CompanyProfileRules` in the Domain holds the limits and formats
- **Pros:**
  - The same pattern as sign-up (`EmailAddressRules`, `PasswordPolicy`, `Provider.Create` guards). The Domain can't be put into an invalid state. Error codes stay in Application, next to `AuthErrorCodes`.
- **Cons:**
  - The rules run twice. The shared `CompanyProfileRules` keeps them from drifting apart.

#### Option B: Domain methods return a result with error codes
- **Pros:**
  - The rules run once.
- **Cons:**
  - The Domain would hold API error codes, unlike the rest of the code base.

### D. Onboarding on a profile that already has data

#### Option A: Overwrite: set the name and the first phone, keep any further phones, no version check
- **Pros:**
  - A double tap, or a retry after a timeout, gives the same result and never an error. P-02 is shown only right after sign-up, so a filled profile is rare.
- **Cons:**
  - Last write wins if the same account edits the profile on another device at the same moment, which is very unlikely during onboarding.

#### Option B: Refuse with `409` when a phone is already saved
- **Pros:**
  - Never overwrites.
- **Cons:**
  - A retry after a lost response shows an error for a save that worked. It also needs one more code and text.

### E. How many error codes

#### Option A: One code for each kind of rule, with `field` saying where (`profile.too_long` on `businessName` or `address`)
- **Pros:**
  - Few codes. The client form also limits lengths with `maxlength`, so the length error is a server guard that users will hardly ever see.
- **Cons:**
  - The text can't name each field's limit.

#### Option B: One code for each field and rule (`profile.business_name_too_long`, `profile.address_too_long`, ...)
- **Pros:**
  - Each text can be exact.
- **Cons:**
  - More codes and texts for errors that won't be shown.

## 4. Chosen approach and why

1. **A (phones): Option A, the `ProviderPhones` child table with `OwnsMany` and `Position`.**  
   **Reason:** the order is explicit and can be checked in the database, isolation comes from the owner, and later search by phone stays simple. The model test is changed to accept an owned type only when its owner has the isolation filter. That keeps the guard as strict as it is today.

2. **B (version): Option A, `int Version` in the Domain with an EF concurrency token.**  
   **Reason:** the task asks for domain tests of the version, it's readable in the contract, and only profile edits raise it. A race between reading and saving is still caught by the database.

3. **C (rules): Option A, an Application validator plus Domain guards over one `CompanyProfileRules`.**  
   **Reason:** it matches the sign-up code, keeps the error codes in Application, and protects the Domain.

4. **D (repeated onboarding): Option A, overwrite the name and the first phone.**  
   **Reason:** retries are the likely case, and they should succeed quietly ("as easy as replying to a text").

5. **E (codes): Option A, one code for each kind of rule.** The new codes are `profile.business_name_required`, `profile.phone_required`, `profile.phones_required`, `profile.phone_invalid`, `profile.too_many_phones`, `profile.too_long`, `profile.address_invalid`, and the generic `resource.changed_elsewhere` (`409`, which later entities can reuse).  
   **Reason:** a small contract that covers every rule the task lists.

Also decided:
- `readyToSend` is `Provider.IsReadyToSend`: a non-empty business name and at least one phone. It follows that rule as written and doesn't rely on the endpoints having required the name.
- The `PUT` answer is the full profile, so the client gets the new `version` and `readyToSend` in one call.
- Validation runs before the load. That answer doesn't depend on any data, so it doesn't reveal whether an id exists.
- The business name is required on onboarding and on edit, up to 30 characters, with no character rule.
- The address is one optional string, up to 100 characters after cleanup (curly quotes become straight ones, trim, and every run of whitespace becomes one space), made of Latin letters, digits, spaces and `. , ' " & / ( ) ! -`. There are no separate street, city, state or ZIP fields and no state or ZIP check. The cleanup and the character rule are in `CompanyProfileRules`, so the validator and the Domain guard use the same code.
- At most 2 phones.

## 5. Risks and impact
1. **Isolation:** onboarding and edit must load the Provider through the filtered context and never use `IgnoreQueryFilters`. Integration tests cover another Provider's id on all three endpoints. If the model test is loosened wrongly, a real unfiltered type could slip through. It accepts owned types only under a filtered owner, and a test checks that.
2. **Migration on existing data:** staging already has Providers. All the new columns are nullable except `Version`, which gets `DEFAULT 0`. `AddCompanyProfile` hasn't been merged anywhere, so it's regenerated for the new address shape (new ID `20261111122500_AddCompanyProfile`, replacing `20261110193743_AddCompanyProfile`) rather than followed by a second migration. On a local database that applied the earlier ID, the migrator tries to add the same columns again and fails, so that database must be recreated with `docker compose down -v`. A container test migrates to the previous migration, inserts a Provider, migrates up, and reads it back as an empty profile.
3. **Concurrency race:** a save that changes no row raises `DbUpdateConcurrencyException`. If it isn't caught, the user gets a `500` instead of `409`. The handler catches it, and a test simulates the race.
4. **Contract change:** `GET` only adds fields, so it stays backward compatible. The generated client changes, and `ApiProblemDetailsCode` gets new members. `error-messages.ts` stops compiling until every code has a text, which is intended.
5. **Shared files:** `ErrorCodes`, `ApiProblems`, `ProvidersController`, `error-messages.ts`, `openapi.json`, the generated client, `AppDbContextModelSnapshot` and `AppDbContextModelTests` may also be changed by parallel Story 1.4 and 1.6 tasks. Small merge conflicts are possible. Two migrations made in parallel need a rebase and a new snapshot.
6. **Phone format:** the server stores 10 digits only. Extensions and non-US numbers are refused, and display formatting is left to the client (no phone helper exists yet). Changing the rule later means a data migration.
7. **Full replace on `PUT`:** a field that's left out of the request is cleared. Today there's only one generated client. When Story 1.7 adds the email and the logo, the request and the client have to change together.
8. **Name required on onboarding:** P-02 must send the business name together with the phone. The screen can still be skipped, and then nothing is called.
9. **Address as free text:** with no separate city, state and ZIP, later features can't sort, filter or check by them. Splitting the address later means a data migration. The character rule refuses non-Latin letters such as `é` or `ñ`.
10. **Version on every save:** saving unchanged data still raises the version. That's harmless, but a second open tab gets `409` even though nothing visibly changed.
11. **Caching:** the onboarding and `PUT` answers contain business data, so they get `no-store` like `GET`.

## 6. Technologies
Nothing new is added. The task uses what's already in the project:
- .NET 10 (SDK 10.0.403) and ASP.NET Core Web API 10.0.
- EF Core 10.0.14: `OwnsMany`, a concurrency token, and a migration with `dotnet-ef` 10.0.14.
- SQL Server 2022.
- NSwag 14 for the client.
- Tests: xUnit 2.9.3, NSubstitute 6.2.0, `Microsoft.AspNetCore.Mvc.Testing` 10.0.14, and `Testcontainers.MsSql` 4.16.0 (`SqlServerTestDatabase`).

## 7. Questions for the BA/QA intern
- **Requirements:** are phone extensions ("ext. 12") or non-US numbers needed? Assumed no: 10-digit US numbers only.
- **Requirements:** should the same phone number entered twice be refused? Assumed allowed.
- **Requirements:** the address allows "Latin letters (A–Z)". Are lower-case letters allowed too? Assumed yes.
- **Requirements:** is `#` (as in "Apt #4") needed in the address? It isn't in the agreed list, so it's refused.
- **Requirements:** does the business name have a character rule like the address? Assumed no: any characters up to 30.
- **Acceptance criteria:** the Epic 1 context also gates sending on a verified email. Should `readyToSend` include it, or will the send story check the email separately? This task follows the issue text: name and phone only.
- **Acceptance criteria:** if onboarding is called when a phone is already saved, it overwrites the first phone (decision D). Please confirm.

## 8. Estimate
- Domain model, rules and domain tests: 2 h.
- Mapping, the migration and the container migration test: 1.5 h.
- Application handlers, the validator and unit tests: 2 h.
- Api endpoints, error codes, the contract, the client regeneration and `error-messages.ts`: 1 h.
- Integration tests (onboarding, read, edit, `readyToSend` combinations, the race): 2 h.
- Project checks and the manual Docker Compose check: 1 h.
- Rework for the changed rules (required name, 2 phones, address as one string) and their tests: 2 h.

Estimated: **11.5 hours**.
