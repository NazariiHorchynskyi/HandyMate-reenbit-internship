# Design Note: 2.1-T2. Add the Customer model, migration and endpoints to create, read and edit
**Task:** [2.1-T2 Customer model, migration and endpoints](https://github.com/Reenbit/camp-2026-mmartsinko/issues/116) (Story 2.1: [Create and edit a Customer card](https://github.com/Reenbit/camp-2026-mmartsinko/issues/108))  
**Author:** Roman Melnychuk  
**Date:** 2026-11-16

## 1. What this touches
The first Provider-owned business entity. A Customer has a name, an email, up to 3 phones, up to 3 Addresses, an optional On-site contact, private notes and an edit-conflict version. There are three endpoints: create, read and edit. The server and the contract only. The P-10 screen, the duplicate phone check (2.1-T3), list and search (2.2-T2) and archive (2.3-T2) are separate tasks. There is no delete.

- **Domain** (`Domain/Customers/`): `Customer : IProviderOwned`, `CustomerPhone`, `CustomerAddress`, `CustomerAddressLabel` (Home, Rental, Work, Other) and `CustomerRules`.
- **Application** (`Application/Customers/`): `CustomerValidator`, `CustomerErrorCodes`, `CustomerError`, `CustomerChangeStatus`, `CreateCustomer/`, `UpdateCustomer/`, `GetCustomer/` (with `CustomerDetails`), and the ports `ICustomerRepository` and `ICustomerReader`.
- **Infrastructure:** `AppDbContext.Customers`, `CustomerConfiguration`, `CustomerRepository`, `CustomerReader` and the migration `AddCustomers`. Isolation needs no change: the generic filter and the save guard pick up any `IProviderOwned`.
- **Api:** `CustomersController`, `CreateCustomerRequest`, `UpdateCustomerRequest`, `CustomerResponse` and the new codes in `ErrorCodes`.
- **Contract and client:** `openapi.json`, the generated client and `error-messages.ts`.

## 2. Data flow
**Create:** `POST /api/customers` with `{ name, email, phones[], addresses[{ text, label, otherLabel }], onSiteContactName, onSiteContactPhone, privateNotes }`.
1. JwtBearer checks the token. Without a valid one the answer is `401 auth.unauthorized`.
2. `CustomerValidator` checks every field and collects all the errors. Any error gives `400 validation.failed` with every field error at once, and nothing is written.
3. `Customer.Create(currentProviderId, utcNow, …)` builds the Customer with `Version` 0. The Provider comes from the token (`ICurrentProvider`), never from the request. `ICustomerRepository.Add` and `SaveChangesAsync` save it, and the save guard checks that `ProviderId` is the current Provider.
4. The answer is `201` with `Location: /api/customers/{id}`, the full Customer and `Cache-Control: no-store`.

**Read:** `GET /api/customers/{id}`. `ICustomerReader` reads through the isolation filter, with phones and Addresses in `Position` order. An unknown id or another Provider's id gives `404 resource.not_found` with the same body. Otherwise `200` with the full Customer. Both answers get `no-store`.

**Edit:** `PUT /api/customers/{id}` with the same body plus `version`.
1. Validation runs first, as on create. Any error gives `400`.
2. `FindAsync` loads through the filter. Unknown or another Provider's id gives `404`.
3. If `version` is not the saved `Version`, the answer is `409 resource.changed_elsewhere`.
4. `customer.Update(…)` replaces everything: the lists are replaced as a whole (the request order becomes `Position` 0..n), and a field that is left out is cleared. `Version` goes up by 1.
5. EF Core adds `WHERE Version = @read` to the update. A save that got in between steps 3 and 5 changes no row and gives the same `409`. `CustomerRepository` handles this exactly like `ProviderRepository`, including the case where two saves both insert a phone or Address at the same new `Position`.
6. The answer is `200` with the full Customer and the new `version`.

**Data written** (migration `AddCustomers`, after `AddTaxSettings`):

`Customers`:

| Column | Type | Notes |
|---|---|---|
| `Id` | uniqueidentifier | Primary key, version 7 GUID |
| `ProviderId` | uniqueidentifier | Foreign key to `Providers`, cascade, index `IX_Customers_ProviderId` |
| `Name` | nvarchar(100) | Not null |
| `Email` | nvarchar(254) | Not null |
| `OnSiteContactName` | nvarchar(100) | Null |
| `OnSiteContactPhone` | varchar(10) | Null |
| `PrivateNotes` | nvarchar(1000) | Null |
| `Version` | int | Default 0, concurrency token |
| `CreatedAt` | datetimeoffset | When the card was created (UTC), as on `Providers`; nothing reads it yet |

`CustomerPhones`: `CustomerId`, `Position`, `Number` varchar(10). Primary key `(CustomerId, Position)`, cascade from `Customers`.

`CustomerAddresses`: `CustomerId`, `Position`, `Text` nvarchar(250), `Label` nvarchar(10) (the label name as text), `OtherLabel` nvarchar(20) null. Primary key `(CustomerId, Position)`, cascade from `Customers`.

**Delete behaviour.** Cascade from `Providers` is the same as `ProviderPhones`. Only account removal could ever use it, and that feature does not exist. Customers themselves are never deleted, and there is no endpoint for it. No row exists before this migration, so there is nothing to backfill.

## 3. Alternatives

### A. Phones and Addresses
- **Option A (chosen): owned child tables (`OwnsMany`) with `Position`, as `ProviderPhones`.** They load, save and are isolated with the Customer. The order is explicit, and the model test already accepts owned types under a filtered owner.
- **Option B: a JSON column.** One table, but searching by part of a phone (2.2-T2) and the duplicate check (2.1-T3) become JSON queries, and the database cannot check the shape.
- **Option C: entities of their own, each `IProviderOwned`.** That splits one card into three aggregates and adds a second `ProviderId` copy, for no gain.

### B. On-site contact
- **Option A (chosen): two nullable columns.** Simple, and the field errors map 1:1 to columns.
- **Option B: an optional complex type.** Neater in the Domain, but it adds mapping for two fields.

### C. Where the Provider comes from
- **Option A (chosen): flat routes `/api/customers[/{id}]`, with the Provider from the token.** No id in the URL can be wrong, and isolation does the rest.
- **Option B: `/api/providers/{providerId}/customers/{id}`.** Mirrors the Company profile routes, but every handler then has to compare the URL id with the token, which is exactly the pattern 1.3-T5 moved away from.

### D. Phone normalization
- **Option A (chosen): reuse `CompanyProfileRules.TryNormalizePhone` as it is.** One phone rule in the whole app. 2.1-T3 then compares numbers stored in the same form, and tap-to-call only gets real US numbers.
- **Option B: a looser rule, "any 10 digits after removing +1", which is the card's wording read literally.** It would accept `012 345 6789`, which cannot be dialled.

## 4. Chosen approach and why
**A.A, B.A, C.A, D.A.** Each one copies an existing pattern: the `ProviderPhones` table, `Version` as the 409, `IProviderOwned` with the filter and the save guard, and the validator with the Domain guards over one rules class.

**Rules** (`CustomerRules`, Domain). The validator turns each broken rule into a code. `Customer.Create` and `Update` guard the same rules by throwing.

| Field | Rule |
|---|---|
| **Name** | Cleaned like an address (`CompanyProfileRules.CleanAddress`: curly `’ ‘` become `'`, the ends are trimmed, and every run of whitespace becomes one space), then turned into the composed Unicode form (NFC), so an `é` typed on a Mac counts as one letter. Required, up to 100 (the card; not the Business name's 30). Allowed, as for the Business name (BA decision, section 7, question 2): any letter (accents included, as the card says), the digits 0–9, the space and `CompanyProfileRules.AddressPunctuation` (`. , ' " & / ( ) ! -`), with at least one letter or digit. `Mary-Jane O'Brien`, `José García`, `Dr. John Smith`, `Smith & Sons`, `Oak Street Rentals, LLC` and `3M Property` pass. `John #2`, `a@b`, an emoji and `-.'` do not. |
| **Email** | Required. Trimmed, up to 254 (the column, as the profile email), and `EmailAddressRules.IsValid`. Saved as typed. |
| **Phones** | 0 to 3. Accepted as typed: `(555) 234-5678`, `555-234-5678`, `555.234.5678`, `5552345678`, `+1 555 234 5678`, `1 (555) 234-5678`. Stored as the 10 digits `5552345678`. Refused: 9 or 11+ digits, letters, extensions, and an area code or exchange starting with 0 or 1. An empty entry in the list is refused too. The same number twice is allowed (as on the profile). |
| **Addresses** | 0 to 3. `Text` is cleaned with `CompanyProfileRules.CleanAddress` (reused, not changed) and is required in each entry, up to 250. Allowed characters come from the Customer's own rule, `CustomerRules.IsValidAddressText`: any letter (so `Calle Peña` works), digits, the space, and `CompanyProfileRules.AddressPunctuation` plus `#`. The Company rule stays as it is. `Label` is required (Home, Rental, Work or Other, as a string in JSON). With Other, `OtherLabel` is required (2.1-T1: "Add a label."), cleaned the same way, up to 20, and has the same characters as an address. With any other label it is ignored and saved as null. |
| **On-site contact** | Optional, and each part is optional on its own: a name only (`Mike`) or a phone only is saved as given. Both empty means no contact. The name follows the Name rules, the phone the Phone rules. |
| **Notes** | `PrivateNotes`: optional, only the ends trimmed (line breaks inside stay), up to 1,000 characters as .NET counts them (an emoji counts 2, so the server may refuse slightly earlier than a client counter that counts emoji as 1). Empty means null. The form lets people type past 1,000 and shows the error (2.1-T1), so this is a field error with its own code, not only a guard. |

**Error codes** (`CustomerErrorCodes`, one per kind of rule, with `field` saying where, as in decision E of 1.5-T1). The texts go into `error-messages.ts`. The texts marked *2.1-T1* are fixed by Andriy's form design ([PR #127](https://github.com/Reenbit/camp-2026-mmartsinko/pull/127), `design-note-customer-form-and-card.md`). The texts marked *proposed* are not agreed yet.

| Code | Fields | Text |
|---|---|---|
| `customer.name_required` | `name` | "Add a customer name." *(2.1-T1)* |
| `customer.name_invalid` | `name`, `onSiteContactName` | "Use only letters, numbers, spaces and these signs: . , ' \" & / ( ) ! -" *(BA decision, 16.11; the Company profile's style)* |
| `customer.email_required` | `email` | "Enter an email like name@example.com." *(2.1-T1; open, the empty-Email text is not agreed)* |
| `customer.email_invalid` | `email` | "Enter an email like name@example.com." *(2.1-T1)* |
| `customer.phone_invalid` | `phones[i]`, `onSiteContactPhone` | "Enter 10 digits." *(2.1-T1)* |
| `customer.too_many_phones` | `phones` | "You can add up to 3 phone numbers." *(proposed)* |
| `customer.too_many_addresses` | `addresses` | "You can add up to 3 addresses." *(proposed)* |
| `customer.address_required` | `addresses[i].text` | "Add the address or remove this line." *(proposed)* |
| `customer.address_invalid` | `addresses[i].text`, `addresses[i].otherLabel` | "Use only letters, numbers, spaces and these signs: . , ' \" & / ( ) ! - #" *(proposed)* |
| `customer.address_label_required` | `addresses[i].label` | "Pick a label: Home, Rental, Work or Other." *(proposed)* |
| `customer.other_label_required` | `addresses[i].otherLabel` | "Add a label." *(2.1-T1)* |
| `customer.notes_too_long` | `privateNotes` | "Use up to 1,000 characters." *(2.1-T1)* |
| `customer.too_long` | `name`, `email`, `addresses[i].text`, `addresses[i].otherLabel`, `onSiteContactName` | "This is too long. Please shorten it." *(proposed, the same text as `profile.too_long`)* |

- The notes have their own too-long code because 2.1-T1 gives them their own text. The other too-long cases share one code, as on the profile: the form limits their length, so their text is a server guard that is rarely seen.
- `too_many_*`, `address_required` and `address_label_required` are server guards too. 2.1-T1 caps the rows at 3, ignores empty rows and always selects a label (Home by default).
- An empty Email has its own code, so the agreed text can later change in the client only.
- The Company profile's `profile.phone_invalid` text is now "Enter 10 digits." too, the same as `customer.phone_invalid` (answer to question 1 in section 7).
- Over 3 phones or Addresses, the entries are not checked one by one, as on the profile.
- An unknown label string (not one of the four) fails JSON binding with a plain `validation.failed`. Only a broken client can send it.

**Isolation.**
- **Reads:** the `ProviderIsolation` filter applies to `Customers`, with phones and Addresses under it, so another Provider's id and an unknown id are both `null` and give the same `404`.
- **Writes:** `ProviderId` has a private setter and is set once, in `Create`, from the token. No method changes it. The save guard refuses a Modified row whose `ProviderId` is not the current Provider or has changed, and `ProviderId` is a concurrency token. The request has no `providerId` field at all.

**Private notes.**
- The field is called `PrivateNotes` everywhere (Domain, `CustomerDetails`, request, response), so a reader of any payload sees what it is.
- Only the full card read model `CustomerDetails` and the card's own request and response carry it. Later list rows, Document parties, emails and Customer links get their own types without it.
- An architecture test fails if any other Application or Api type gets a property named `PrivateNotes`, the same idea as the model allowlist.
- Never logged: the handlers log ids only.

**API.** The routes are listed above. Status codes:

| Endpoint | Codes |
|---|---|
| `POST` | `201` with `Location`, `400`, `401` |
| `GET` | `200`, `401`, `404` |
| `PUT` | `200`, `400`, `401`, `404`, `409` |

- `500` is documented as on the Provider endpoints. There is no `DELETE`.
- The version travels as on the Company profile: `version` in every answer, sent back in the `PUT` body as a strict JSON number.
- The response is `{ id, name, email, phones[], addresses[{ text, label, otherLabel }], onSiteContactName, onSiteContactPhone, privateNotes, version }`. Phones are 10 digits, and the client formats them.

**For the next tasks.**
- **2.1-T3 (duplicate phone):** an exact match on the stored 10 digits among the current Provider's other Customers, through `CustomerPhones` joined to `Customers` under the filter. 2.1-T1 has settled the rules: a Customer's own numbers never count, and the On-site phone is not checked. On a match nothing is saved, and the answer names the existing Customer. "Save anyway" then sends the save again with a flag. So 2.1-T3 adds that flag and a new answer to the `POST` and `PUT` built here, without changing their other fields. The phone index belongs to 2.1-T3, together with the query it serves: whether `ProviderId` is copied into `CustomerPhones`, and the exact key, depend on that query.
- **2.2-T2 (list and search):** the list is A–Z by name, so a `(ProviderId, Name)` index and a summary read model without `PrivateNotes` come with 2.2-T2. Search by part of a phone is `LIKE '%…%'`, which no B-tree index helps.
- **2.3-T2 (archive):** adds `ArchivedAt` and its own named filter next to `ProviderIsolation`. Nothing here blocks it.

## 5. Risks and impact
1. **Isolation.** This is the first real `IProviderOwned` table. The read, edit and create paths must never use `IgnoreQueryFilters`. API tests cover another Provider's id on `GET` and `PUT`. A container test shows that a write to another Provider's Customer is refused.
2. **409 race.** This is the same concurrency handling as `ProviderRepository`, written again in `CustomerRepository` (about 40 lines). Pulling it into a shared helper would change existing code, so it is not done here. A repository test covers the race.
3. **Double tap on Save (create).** Two `POST`s make two Customers. The client disables the button while saving, and 2.1-T3's duplicate phone warning catches most repeats. No idempotency key is added.
4. **Full replace on `PUT`.** A field left out is cleared. There is only one client, generated from the contract.
5. **Texts from the design.** Five texts come from 2.1-T1 ([PR #127](https://github.com/Reenbit/camp-2026-mmartsinko/pull/127), not merged yet). If they change in review, only `error-messages.ts` changes, not the codes.
6. **Personal data.** Names, emails, phones, Addresses and notes never reach logs. EF Core sensitive data logging stays off, and the save guard's messages name the entity type only.
7. **Shared files.** `AppDbContext`, `ErrorCodes`, `openapi.json`, the generated client, `error-messages.ts` and the model snapshot may conflict with parallel Epic 2 work. Only new entries are added. `src/server/README.md` says "none yet, Customers come in Epic 2" about `IProviderOwned`, and that line will need a small update (with Roman's OK).
8. **Migration.** It is new tables only, so existing Providers are unaffected. A container test migrates from `AddTaxSettings` with an existing Provider and then saves a Customer.

**Tests.**
- **Domain:**
  - `CustomerRules`: names with accents, digits and the Business name signs (`Smith & Sons`, `3M Property`), a curly apostrophe and NFD; refused `#`, `@`, an emoji and a name with no letter or digit; 100 and 101 characters; addresses with `#` and accents; 250 and 251; other label 20 and 21; notes 1,000 and 1,001.
  - `Customer`: `Create` and `Update` guards; `Version` 0, then +1; list order and replacement; Other text required with Other and dropped for other labels; `ProviderId` required and unchanged by `Update`.
- **Validator:** every code on its field; every error at once; empty versus invalid email; 3 and 4 phones or Addresses.
- **Handlers** (NSubstitute): create saves with the token's Provider and does not save on invalid input; read null gives not found; update gives `Invalid` before any load, `NotFound`, `ChangedElsewhere` (stale version and a lost race) and `Saved`.
- **Infrastructure** (SQL Server container):
  - migration (columns, keys, foreign keys, and from `AddTaxSettings` with a Provider);
  - repository and reader (order, replace, clear, the race);
  - isolation on the real `Customer` (reads, a foreign update refused, `ProviderId` cannot move);
  - the model test passes unchanged.
- **API:**
  - create gives `201` with `Location`, and `GET` returns it;
  - edit gives `200`;
  - `400` with field errors;
  - `409` from a stale version;
  - `404` for another Provider's and a missing id, with the same body, on `GET` and `PUT`;
  - `401`, `no-store`;
  - `privateNotes` comes back only on the card endpoints.
- **Architecture:** only the allowed types have `PrivateNotes`.

## 6. Technologies
Only what the project already uses: .NET 10 and ASP.NET Core 10, EF Core 10 (`OwnsMany`, a concurrency token, a migration with `dotnet-ef`), SQL Server 2022, NSwag 14, and xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing` and `Testcontainers.MsSql` for tests.

## 7. Questions for the BA/QA intern
1. **Phone error text.** The card wants "Enter 10 digits." for Customers, and the Company profile says "Enter a 10-digit US phone number, like (555) 234-5678." The two screens will show different texts for the same rule. Also, the same rule refuses an area code or exchange starting with 0 or 1, so `(055) 234-5678` has 10 digits but still gets "Enter 10 digits." Should both screens use one text, and which one? Until answered, Customers use the card's text, and the Company profile is unchanged.  
   **Answered (Nazarii, 2026-11-16):** keep the US phone rule, so a number whose area code or exchange starts with 0 or 1 is invalid (`customer.phone_invalid`). The Company profile and Customers now use one text, "Enter 10 digits." (`profile.phone_invalid` changed in `error-messages.ts`; the onboarding Design Note keeps the old text as a historical record).
2. **Business customers.** The card says the Name is "letters including accents". Landlords and property managers (the "Rental" label) often have names like `Oak Street Rentals, LLC`, `Smith & Sons` or `3M Property`. Should the Name also allow digits, `&` and `,`? Until answered, they are refused with `customer.name_invalid`. Is its proposed text "Use letters, spaces, hyphens, apostrophes or periods." fine?
   **Answered (Tanya, BA, 2026-11-16):** "take the same rules as for Business name". The Name and the On-site contact's name now allow any letter (accents kept, as the card says), the digits 0–9, the space and `. , ' " & / ( ) ! -`, with at least one letter or digit. The length stays 100 (the card), not the Business name's 30. The `customer.name_invalid` text is now "Use only letters, numbers, spaces and these signs: . , ' \" & / ( ) ! -".

## 8. Estimate
**6 hours** (Roman's estimate).

| Task | Estimate | Actual | Similar to this task in |
|---|---|---|---|
| 1.4-T1 password reset endpoints | 4 h | about 4 h | Three endpoints with validation, error codes, `openapi.json`, client regeneration and integration tests |
| 1.5-T1 Company profile model and endpoints (Nazarii) | 11.5 h | not recorded | The same shape: an entity with an owned child table, a migration with its container test, a version and `409`, three endpoints |

This task has more data than 1.4-T1 (two child tables and 13 field codes with their tests) but no email, no token provider and no client calls. Unlike 1.5-T1, every pattern it needs already exists and is copied, not designed. 6 h fits. If it slips, it will be the test matrix (rules times fields), about +1 h.

**Actual:** about 2.5 h (2026-11-16), including the Design Note and QA.

## 9. Progress
- **2026-11-16, implemented** as in sections 1–4: the entity and its rules (`5bdc145`); persistence, isolation and the `AddCustomers` migration (`8f0643a`); the validator and the create, read and edit handlers (`63dcc6d`); the endpoints, error codes and client texts (`b7a8b3f`).
- **Checks, 2026-11-16 (on `7c4e554`):** `dotnet format --verify-no-changes` passes; `dotnet build` with 0 warnings; `dotnet test` with Docker passes (Domain 270, Application 390, Architecture 9, Infrastructure 274 + 1 skipped, Api 419 + 10 skipped; besides the skips from before this task, one is QA case P7, see below); `openapi.json` regenerated and the client regenerated; `npm run check` passes (1,316 tests; the only build warning is the existing style budget of `company-profile-form.scss`); `npm audit --omit=dev`: 0 vulnerabilities; no vulnerable NuGet packages.
- **API run, 2026-11-16 (Roman, `manual-check-2.1-T2.ps1` against the Docker Compose project `camp16`): passed.** All 7 steps gave the expected results, and the API logs had no customer data.
- **QA, 2026-11-16: passed, except F1.** `CustomersQaTests.cs` (`7c4e554`): 67 passed; V3 (nothing saved on a `POST` `400`) and the UI cases are manual, since no endpoint lists Customers yet and the screens come with 2.1-T3 and 2.1-T4. Report: `D:\Reenbit-Docs\qa-report-2.1-T2.md`.
  - **F1, closed by design (2026-11-16):** a 10-digit phone whose area code or exchange starts with 0 or 1 (`055 234 5678`, `555 134 5678`) is refused with `customer.phone_invalid`, but the card says only "exactly 10 digits". This is the US phone rule chosen in section 4 (D.A). Both cases of QA test P7 were skipped until the answer to question 1 in section 7. Nazarii decided to keep the US rule, so P7 now expects `customer.phone_invalid` on `phones[0]` (`a2ced63`), and `CustomersQaTests.cs` runs 69 passed, 0 skipped.
- **2026-11-16, two rule updates after the team and BA answers.** One phone text on the Company profile and Customers, "Enter 10 digits." (question 1, `d62f559`). The Customer Name and the On-site contact's name now use the Business name characters, with accents kept and the length still 100 (question 2, Tanya); risk 5 (business names) is removed. The QA cases N3 and O4 in `CustomersQaTests.cs` changed with them: the business names now pass, and `John #2`, `a@b` and `-.'` still return `customer.name_invalid`. Checks: `dotnet format --verify-no-changes` passes; `dotnet build` with 0 warnings; `dotnet test` with Docker passes (Domain 277, Application 396, Architecture 9, Infrastructure 274 + 1 skipped, Api 424 + 9 skipped); `openapi.json` and the client regenerated (the `name` description); `npm run check` passes (1,317 tests).