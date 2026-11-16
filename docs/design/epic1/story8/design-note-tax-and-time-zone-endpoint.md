# Design Note: 1.8-T1. Add the endpoint for editing tax settings and the time zone
**Task:** [1.8-T1 Add the endpoint for editing tax settings and the time zone](https://github.com/Reenbit/camp-2026-mmartsinko/issues/42) (Story 1.8: "Tax settings and time zone")  
**Author:** Nazarii Horchynskyi  
**Date:** 2026-11-13

## 1. What this touches
The `Provider` gets Tax settings: a tax name and a tax rate. The time zone already exists (`TimeZoneId`, set at sign-up) and becomes editable. One new endpoint saves both, because P-23 "Tax and time zone" is one screen with one Save: `PUT /api/providers/{id}/tax-and-time-zone`. The read endpoint `GET /api/providers/{id}` also returns the tax name and rate. This task covers the server only. The client gets the regenerated API client and texts for the new error codes; the P-23 design and screen are 1.8-T2 and 1.8-T3.

- **Domain:** a `TaxSettings` value object (`Name`, `Rate`) with its rules, `Provider.TaxSettings`, and the method `Provider.UpdateTaxAndTimeZone(taxSettings, timeZoneId)`, which raises `Version`. `TaxRules` holds the name limit, the allowed characters and the rate limits. `TimeZoneRules` holds the list of supported time zones.
- **Application:** `Providers/UpdateTaxAndTimeZone/` (command, handler, result), `TaxAndTimeZoneValidator` (field codes), new codes in `ProfileErrorCodes`, `ProviderProfile` extended with `TaxName` and `TaxRate`.
- **Infrastructure:** `ProviderConfiguration` maps `TaxSettings` as an EF complex type into two new `Providers` columns. `ProviderReader` reads them. Migration `AddTaxSettings`.
- **Api:** a new action in `ProvidersController`, `UpdateTaxAndTimeZoneRequest`, an extended `ProviderProfileResponse`, the new codes in `ErrorCodes`.
- **Contract and client:** `openapi.json`, `src/client/src/app/api/generated`, `error-messages.ts`.
- **Not in this task:** applying the tax to Estimates and Invoices (Epic 4), the "new items taxable by default" setting (OQ-39), and the sign-up change for a time zone outside the U.S. (see section 7).

## 2. Data flow
**Read:** `GET /api/providers/{id}`
1. Works as today: `401` without a token, `404 resource.not_found` for an unknown id or another Provider's id, `no-store` on every answer.
2. `ProviderReader` also reads the two tax columns.
3. The response adds `taxName` (string, or `null` when there is no tax) and `taxRate` (number, `0` when there is no tax). `timeZoneId` and `version` are already there.

**Edit:** `PUT /api/providers/{id}/tax-and-time-zone` with `{ taxName, taxRate, timeZoneId, version }`
1. JwtBearer checks the token, as on every endpoint. Without a valid token the answer is `401 auth.unauthorized`.
2. `TaxAndTimeZoneValidator` checks every field and collects the errors:
   - `taxRate` missing → `profile.tax_rate_required` on `taxRate`;
   - `taxRate` below 0, above 100, or with more than 3 decimal places → `profile.tax_rate_invalid` on `taxRate`. The screen ignores such keystrokes, so this is a server guard only;
   - when `taxRate` is above 0, the tax name is cleaned up first, like the address: curly quotes become `'`, the ends are trimmed and every run of whitespace becomes one space. Then:
     - empty → `profile.tax_name_required` on `taxName`;
     - over 30 characters → `profile.too_long` on `taxName`;
     - any character other than Latin letters (A–Z, a–z), the space and `- . , ' & / ( )` → `profile.tax_name_invalid` on `taxName`. Digits are refused;
   - when `taxRate` is 0, the tax name is ignored and cleared ("tax-exempt");
   - `timeZoneId` missing or not in the supported list → `profile.time_zone_invalid` on `timeZoneId`.

   Any error → `400 validation.failed` with all the field errors at once. Validation runs before the load, so the answer doesn't reveal whether an id exists.
3. `IProviderRepository.FindAsync(id)` loads the Provider through the isolation filter. An unknown id or another Provider's id → `404 resource.not_found`.
4. If `request.version` isn't equal to the saved `Version` → `409 resource.changed_elsewhere` ("This was changed on another device. Reload to see the latest.").
5. `provider.UpdateTaxAndTimeZone(TaxSettings.Create(name, rate), timeZoneId)` replaces the tax settings and the time zone. `Version` + 1.
6. On save, EF Core adds `WHERE Version = @read` to the update. If another save got in between steps 4 and 6, the update changes no row and the handler turns `DbUpdateConcurrencyException` into the same `409`.
7. `200` with the full profile, including the new `version`, and `no-store`.

**Data written:**
- `Providers`: the new columns `TaxName` (nvarchar(30), null) and `TaxRate` (decimal(6,3), not null, default 0). `TimeZoneId` is already there.
- The migration gives existing Providers `TaxRate` 0 and `TaxName` null, which means "no tax", as Story 1.5 expects after sign-up.

**Rate format:** the rate is a JSON number in percent, for example `8.875`. The server stores it exactly as `decimal(6,3)`, so `8.875` is stored as `8.875`, and `8.5` as `8.500`. The client shows it without extra zeros.

## 3. Alternatives

### A. Endpoint shape

#### Option A: A separate `PUT /api/providers/{id}/tax-and-time-zone` for the P-23 screen
- **Pros:**
  - Matches the screen: one request for one Save. The Company profile `PUT` stays as it is.
  - Each request has only its own fields, so a screen can't clear fields it doesn't show.
- **Cons:**
  - One more endpoint, request type and handler.

#### Option B: Add the tax fields and the time zone to the existing `PUT /api/providers/{id}`
- **Pros:**
  - One edit endpoint for the whole Provider.
- **Cons:**
  - That `PUT` replaces everything, so P-23 would have to send the name, phones and address it doesn't show, and P-21 the tax it doesn't show. A missing field would clear data.

#### Option C: `PATCH /api/providers/{id}` with only the changed fields
- **Pros:**
  - Flexible for every screen.
- **Cons:**
  - "Missing" and "cleared" need different handling in JSON. More rules and tests than the project needs for two screens.

### B. Where the tax settings are stored

#### Option A: An EF complex type `TaxSettings` mapped into `Providers` columns
- **Pros:**
  - The name and the rate always change together and are checked together, in one value object. Epic 4 can copy the same object onto a new Document.
  - OQ-39 can later add "new items taxable by default" as one more property and one column, without a rewrite (Story 1.8 note for the developers).
  - No extra table or join.
- **Cons:**
  - Complex types are newer in EF Core than owned types; the mapping needs a test.

#### Option B: Two plain properties on `Provider`
- **Pros:**
  - The simplest mapping.
- **Cons:**
  - The rule "0% clears the name" lives in `Provider`, and Epic 4 has to copy two loose values.

#### Option C: A separate `TaxSettings` table
- **Pros:**
  - Room for several taxes later.
- **Cons:**
  - The client asked for one tax rate (TAX-2), so the extra table and join bring nothing.

### C. How the rate is stored

#### Option A: `decimal(6,3)` in percent, a JSON number
- **Pros:**
  - Exact: 8.875 stays 8.875. Holds 0 to 100.000. Readable in the database and in the contract.
- **Cons:**
  - The client must not send a value made by float arithmetic, such as 8.874999. It should send the typed value.

#### Option B: An integer in thousandths of a percent (8.875% → 8875)
- **Pros:**
  - No decimal handling anywhere.
- **Cons:**
  - Easy to misread in the database, the contract and the tests.

### D. Which time zones are accepted

#### Option A: Any IANA id that .NET recognizes, as at sign-up
- **Pros:**
  - No list to keep.
- **Cons:**
  - Accepts zones outside the U.S., which Story 1.8 replaces with Eastern Time.
  - The check depends on the time zone data in the container image.

#### Option B: A fixed list of US time zones in `TimeZoneRules`
- **Pros:**
  - Matches the market (U.S. only) and the select on P-23. The check is a list lookup, with no runtime time zone data.
  - The same list can later be used by sign-up for the "outside the U.S." rule.
- **Cons:**
  - The client keeps the same list with its labels, as it already mirrors the business name limit. A test or a review must keep them equal.

### E. Edit-conflict version

#### Option A: Reuse `Provider.Version`, raised by every change of the Provider
- **Pros:**
  - No new concurrency token. The same `409` handling as the Company profile.
- **Cons:**
  - A save on P-23 on one device makes a P-21 save on another device that was opened earlier fail with "changed on another device", even though they edit different fields.

#### Option B: A separate `TaxVersion` for P-23
- **Pros:**
  - P-21 and P-23 never block each other.
- **Cons:**
  - A second token to raise, map, return and test. EF Core checks both tokens on every update of the row anyway.

## 4. Chosen approach and why

1. **A (endpoint): Option A, a separate `PUT /api/providers/{id}/tax-and-time-zone`.**  
   **Reason:** one Save on P-23 is one request, and neither screen can clear the other screen's fields.

2. **B (storage): Option A, the `TaxSettings` complex type in `Providers` columns.**  
   **Reason:** the name and the rate are one rule, OQ-39 can add a field without a rewrite, and Epic 4 can copy it as one value.

3. **C (rate): Option A, `decimal(6,3)` in percent.**  
   **Reason:** exact, readable and in the range the story asks for (0–100%, up to 3 decimal places).

4. **D (time zones): Option B, a fixed list of US time zones.**  
   **Reason:** the product is U.S. only, the screen needs a list anyway, and the check doesn't depend on the container's time zone data.  
   **The list (11 time zones):** Atlantic (`America/Puerto_Rico`), Eastern (`America/New_York`), Central (`America/Chicago`), Mountain (`America/Denver`), Mountain without daylight saving, Arizona (`America/Phoenix`), Pacific (`America/Los_Angeles`), Alaska (`America/Anchorage`), Hawaii-Aleutian with daylight saving (`America/Adak`), Hawaii (`Pacific/Honolulu`), Samoa (`Pacific/Pago_Pago`) and Chamorro, Guam and the Northern Mariana Islands (`Pacific/Guam`).

5. **E (version): Option A, reuse `Provider.Version`.**  
   **Reason:** both screens load the profile when they open, so a conflict needs two devices editing at the same moment. Then "reload" is a safe answer. The Story 1.7 logo methods raise the same version too.

Also decided:
- The new codes are `profile.tax_rate_required`, `profile.tax_rate_invalid`, `profile.tax_name_required`, `profile.tax_name_invalid` and `profile.time_zone_invalid`. The name length reuses `profile.too_long`, and the conflict reuses `resource.changed_elsewhere`.
- Rate 0 always means "no tax": the name is stored as `null`, whatever was sent. There is no separate "never saved" state, so after sign-up the screen shows 0% and an empty name.
- 100% is allowed; the range is inclusive.
- The `PUT` answer is the full profile, so the client gets the new `version` in one call.
- The time zone changes only through this endpoint. Nothing on the server changes it automatically, so it doesn't change when the Provider travels.
- The tax name cleanup and the character rule are in `TaxRules`, so the validator and the Domain guard use the same code, as with the address.

## 5. Risks and impact
1. **Isolation:** the handler must load the Provider through the filtered context and never use `IgnoreQueryFilters`. Integration tests cover another Provider's id on the new endpoint.
2. **Migration on existing data:** staging already has Providers. `TaxName` is nullable and `TaxRate` gets `DEFAULT 0`, so existing rows read as "no tax". A container test migrates to the previous migration, inserts a Provider, migrates up and reads it back with rate 0 and no name.
3. **Time zones already stored outside the list:** sign-up stores any valid IANA zone today, for example `Europe/Kyiv` for a tester outside the U.S. `GET` still returns it, but saving P-23 with it unchanged returns `profile.time_zone_invalid` until a US zone is picked. P-23 (1.8-T3) has to handle a zone that isn't in its list.
4. **False conflicts between screens:** with one shared version, a P-23 save can make a P-21 save on another device return `409`, and the other way round (decision E). The user reloads and saves again.
5. **Concurrency race:** a save that changes no row raises `DbUpdateConcurrencyException`. If it isn't caught, the user gets `500` instead of `409`. The handler catches it, and a test simulates the race.
6. **Rate precision from the client:** a value built with float math can arrive with more than 3 decimal places and be refused. The client must send the typed value.
7. **Lists out of step:** the client's time zone list must match `TimeZoneRules`. A zone the client offers but the server refuses would make P-23 unusable for that zone.
8. **Times already stored:** today only the Trial start and token times are stored, all in UTC, so changing the time zone converts nothing. Visits (Epic 7) and Documents (Epic 4) must follow the story: existing Visits and the dates of sent Documents stay as they are.
9. **Tax on existing Documents:** there are none yet. Epic 4 must copy the tax onto a Document when it's created, so later changes affect only new Documents (FR29).
10. **Shared files with Story 1.7:** `Provider`, `ProviderProfile`, `ProviderProfileResponse`, `ProviderConfiguration`, `ProvidersController`, `ErrorCodes`, `error-messages.ts`, `openapi.json`, the generated client and `AppDbContextModelSnapshot` are also changed by the 1.7 branches (logo, profile email). Merge conflicts are likely. Two migrations made in parallel need a rebase and a new snapshot.
11. **Contract change:** `GET` only adds fields, so it stays backward compatible. `ApiProblemDetailsCode` gets new members, and `error-messages.ts` stops compiling until every code has a text, which is intended.

## 6. Technologies
Nothing new is added. The task uses what's already in the project:
- .NET 10 (SDK 10.0.403) and ASP.NET Core Web API 10.0.
- EF Core 10.0.14: a complex type, the existing concurrency token, and a migration with `dotnet-ef` 10.0.14.
- SQL Server 2022 (`decimal(6,3)`).
- NSwag 14.7.1 for the client.
- Tests: xUnit 2.9.3, NSubstitute 6.2.0, `Microsoft.AspNetCore.Mvc.Testing` 10.0.14, and `Testcontainers.MsSql` 4.16.0 (`SqlServerTestDatabase`).

## 7. Questions for the BA/QA intern
- **Requirements:** which time zones are on the list, and with which labels? **Answered (2026-11-13): 11 time zones**, the US territories included; the list is in decision D.
- **Requirements:** the tax name allows "Latin letters (A–Z)". Are lower-case letters allowed too? Assumed yes, as in "Sales tax".
- **Requirements:** at 0% the name is cleared. Should the server clear it silently when a name is sent with 0%, or refuse the request? Assumed: cleared silently.
- **Testing:** a save on P-23 can make a P-21 save on another device show "changed on another device" (decision E). Is that acceptable?

## 8. Estimate
Estimated: **5 hours**.

- `TaxSettings`, `TaxRules`, `TimeZoneRules` and domain tests: 1 h.
- Mapping, the migration and the container migration test: 0.5 h.
- Application handler, the validator and unit tests: 1 h.
- Api endpoint, error codes, the contract, the client regeneration and `error-messages.ts`: 1 h.
- Integration tests (read, edit, every field error, another Provider's id, old version, the race): 1 h.
- Project checks and the manual Docker Compose check: 0.5 h.