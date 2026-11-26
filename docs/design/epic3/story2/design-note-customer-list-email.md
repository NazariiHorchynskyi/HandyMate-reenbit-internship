# Design Note: 3.2-T1. Add the email to the Customer list endpoint
**Task:** [3.2-T1 Add the email to the Customer list endpoint](https://github.com/Reenbit/camp-2026-mmartsinko/issues/218) (Story 3.2: "Choose or add a Customer for a Job")  
**Author:** Roman Melnychuk  
**Date:** 2026-11-24

## 1. What this touches
**Server, plus the generated client.** The Choose customer rows of Story 3.2 show each Customer's email, but a row of `GET /api/customers` (default and `?archived=true`) has only `id`, `name`, `phones` and `firstAddress`. This task adds `email` to every row of both lists.

What changes:
- **Application:** `CustomerListItem` gets `Email`.
- **Infrastructure:** `CustomerListReader` selects `c.Email` in its one SQL projection.
- **Api:** `CustomerListItemResponse` gets `Email` and its XML doc; the `ListCustomers` remarks stop saying "the email is never included".
- **Comments:** every comment that says the list never carries the email (the DTO, `CustomerListItem`, the reader, the controller) now says the list never carries the On-site contact or the private notes.
- **Generated:** `openapi.json` and `src/client/src/app/api/generated/`.
- **Client specs only:** the three fixtures typed as `CustomerListItemResponse` (`customers-page.spec.ts`, `archived-customers-page.spec.ts`, `customer-search.spec.ts`) get an `email`, so they compile against the new required field.

**Not in this task:** the Choose customer screen and any other client code, the Customers and Archived customers screens (they ignore the new field), search by email, the Customer card endpoints, the database schema (no migration: the column exists).

## 2. Data flow
1. The client calls `GET /api/customers` (or `?archived=true`) with the Provider's token.
2. `ListCustomersQueryHandler` asks `ICustomerListReader` for the active or archived rows; nothing changes here.
3. `CustomerListReader` runs the same query; the projection now also selects the `[Email]` column. The isolation filter, the archive condition and the A–Z order are unchanged; the On-site contact and private notes columns are still never selected.
4. `CustomerListResponse.From` maps each row with its email; the answer is still `200` with `Cache-Control: no-store`, and `ToString()` of a row still shows the id only.

## 3. Alternatives

### A. How the email reaches the Choose customer screen
#### Option A1: Always in the list row
- **Pros:**
  - One small change; one endpoint and one client cache for the Customers tab and Choose customer.
  - The email is not private: the Provider sees it on the card, and it is their own Customer.
- **Cons:**
  - A few more bytes per row on the Customers tab, which does not show it.
#### Option A2: A separate endpoint or a `?fields=` parameter for the picker
- **Pros:**
  - The Customers tab answer stays as it is.
- **Cons:**
  - A second contract and more tests for the same rows; the gain is a few bytes.

### B. Where `Email` goes in the records
#### Option B1: Right after `Name` (`Id, Name, Email, Phones, FirstAddress`)
- **Pros:**
  - Same order as `CustomerResponse` (the card) and the domain; reads naturally.
- **Cons:**
  - Every positional constructor call changes (all in tests and one projection).
#### Option B2: At the end
- **Pros:**
  - None really: the constructor calls change anyway, because the parameter is required.
- **Cons:**
  - Order differs from the card.

### C. `string` or `string?`
#### Option C1: `string` (required)
- **Pros:**
  - The domain makes the email required (`Customer.GuardEmail`), so it is never null; the generated TS type is `email: string`.
- **Cons:**
  - Client fixtures typed as `CustomerListItemResponse` must add it.
#### Option C2: `string?`
- **Pros:**
  - No fixture changes.
- **Cons:**
  - Lies about the data; the picker would need null handling it never uses.

### D. Order of the "tests first" commit
#### Option D1: Commit (a) holds only the tests that compile against today's code and fail
The Api JSON tests (the row's field set and email values) and the SQL test (the query selects `[Email]`). The constructor updates and `.Email` assertions on `CustomerListItem` go in (b) with the change.
- **Pros:**
  - Every commit builds; (a) is red at run time, (b) turns it green.
- **Cons:**
  - The row-content assertions in the reader tests land with the change, not before it.
#### Option D2: All tests in (a), not compiling until (b)
- **Pros:**
  - Strictly every test before the code.
- **Cons:**
  - Commit (a) does not build, so `git bisect` and CI on that commit break.

## 4. Chosen approach and why
1. **A: A1, always in the row.** **Reason:** the smallest contract change; Story 3.2's picker reads the same list the Customers tab does, and the email is not private data for its owner.
2. **B: B1, after `Name`.** **Reason:** matches the card and costs the same.
3. **C: C1, required `string`.** **Reason:** matches the domain rule; the type tells the client the truth.
4. **D: D1.** **Reason:** each commit builds, and the failing tests still come first.

The tests:
- **Changed, Api (`CustomersControllerTests`):** `List_returns_...` expects the field set `email, firstAddress, id, name, phones` (still no On-site contact or private notes) and each row's email; the archived list's row has its email too.
- **Changed, Infrastructure (`CustomerListReaderTests`):** the SQL test becomes "selects the email but never the On-site contact or the private notes" for both lists; the row-content test checks the email.
- **Changed, Dto (`CustomerListResponseTests`):** a row and the list's `ToString()` still don't contain the email.
- **Kept as they are:** order A–Z, `archivedCount`, `Cache-Control: no-store`, isolation between Providers, nobody signed in, an unreadable `archived` value.
- **Application:** only the constructor calls change.

## 5. Risks and impact
1. **Privacy:** more personal data in the list answer. Mitigated: `no-store` stays, `ToString()` still shows the id only, rows are still limited to the current Provider by the isolation filter, and the On-site contact and private notes stay out (the SQL test keeps checking that).
2. **Client compile:** the new required field breaks the three spec fixtures until they get an `email`; `npm run check` catches it. Screens don't read it, so no behaviour change.
3. **Backward compatibility:** adding a field is safe for the current client; the generated client is regenerated in the same PR.
4. **Performance:** one more `nvarchar` column in an already single query; no new index needed.

## 6. Technologies
- .NET SDK – 10.0.403; ASP.NET Core Web API – 10.0.
- EF Core (SQL Server) – 10.0.14.
- Microsoft.AspNetCore.OpenApi – 10.0.14 (writes `openapi.json` on build).
- NSwag – 14.7 (generates the Angular client).
- xUnit – 2.9.3; Testcontainers.MsSql – 4.16.0; Vitest – 5.

## 7. Questions for the BA/QA intern
- **Future considerations:** should the Choose customer search (3.2, client) also match by email? Not part of this task; the field will be there.

## 8. Estimate
1 hour. Compared with 2.1-T2 (the whole Customer model and its endpoints, about 2.5 h actual): here one field in one projection and one DTO, no domain rules, no migration, no new endpoint; most of the time goes to tests, regeneration and reviews.

- This note – 0.2 h;
- (a) the failing tests – 0.2 h;
- (b) the change in the row, the projection, the DTO and the comments – 0.1 h;
- (c) `openapi.json`, the generated client and the three spec fixtures – 0.15 h;
- `bmad-code-review`, `bmad-review` and fixes – 0.25 h;
- The checks (`dotnet build/test/format`, `npm run check`) – 0.1 h.

## 9. Progress
- **2026-11-24, done** as in section 4. Branch `task/customer-list-email-#218` from `feature/3.2-choose-or-add-customer`.
- **Commits:**
  - this note (`8c584a6`);
  - (a) the failing tests (`f6353e7`): the Api row's field set and emails, and the SQL that selects `[Email]`; 4 tests red before (b);
  - (b) the row, the projection, the DTO and the comments (`27ab167`), with the tests that need the new constructor;
  - (c) `openapi.json`, the generated client and the three spec fixtures (`92a48e9`);
  - review fixes (`54b02dc`, `4bb4611`).
- **Changed from this note:** none in the design. The review added tests: a mapping test for every row field, a different email for each seeded Customer, a mixed-case email that comes back as saved, and Provider B's email absent from Provider A's list. The docs now say the email is trimmed and keeps its case, and name Choose customer.
- **Review** (`bmad-code-review`: four layers, 10 findings; then `bmad-review`: three lenses, 13 findings): 9 patched, 2 deferred (one covers three findings), the rest rejected.
- **Deferred** (`_bmad-output/implementation-artifacts/deferred-work.md`): the missing `GET /api/customers` row in the server README; the client search and rows that ignore the email, for the Choose customer task.
- **Checks:**
  - `dotnet build -c Release`: 0 warnings, 0 errors; `openapi.json` committed.
  - `dotnet test -c Release`: 1,559 passed, 10 skipped (environment-dependent), 0 failed.
  - `dotnet format --verify-no-changes`: clean.
  - `npm run check`: 1,976 tests pass in 103 files. One test failed once while the server tests ran at the same time and passed on its own and in two reruns.
- **PR size:** 15 files, +230 / −40, including this note; 21 lines of it are generated.
- **Actual:** about 35 min (2026-11-24, 17:28–18:03), including this note, the reviews and the checks, against the estimate of 1 h.
