# Design Note: 5.3-T1. The Invoice link API
**Task:** [5.3-T1 Invoice link API (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/480) (Story 5.3: "Invoice screen, Generate link and Copy link")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-08

## 1. What this touches
A new endpoint `POST /api/invoices/{id}/link` gives a Pending Invoice its link for the Customer, the Invoice twin of the Estimate link (4.6-T1): a random token stored on the Invoice and the time it works until (`linkExpiresAt`, 7 × 24 hours from Generate). `GET /api/invoices/{id}` adds `link` and `linkExpiresAt`. Nothing is sent to the Customer. Server only, tests first; the client is only regenerated. The screen, Copy link and the toast (5.3-T2), the Customer's page and `GET /api/public/invoices/{token}` (5.9) and clearing `LinkExpiresAt` on Move to Active (5.4-T1) are not built here.

**Base branch:** `origin/task/invoice-created-on-approval-#463` (5.1-T1, the Invoice model; it has the new `feature/5.1` merged in). Its files change only where this task needs it.

**Shared with 4.6-T1 (reused, not copied):**
- the token: `EstimateLinkToken.New()` (16 random bytes, Base64Url, 22 characters of `A-Z a-z 0-9 - _`), and `EstimateLinkToken.Length` for the column;
- the 7 days and "works": `EstimateRules.LinkLifetime` and `EstimateRules.IsLinkWorking(expiresAt, utcNow)` (`utcNow < expiresAt`);
- the link builder: `ClientLinkBuilder` (`Client:BaseUrl` only, never the request) also implements a new port `IInvoiceLinkBuilder` with `InvoicePagePath = "/i"`; both page links share one private step;
- the shape of the flow: the four cases of Generate, no `version`, one clock reading per request, `LinkToken` as a concurrency token, the lost save read again, the column as `varchar(22) COLLATE Latin1_General_BIN2` with a filtered unique index.

**New for the Invoice:**
- **Domain:** `Invoice.LinkToken`, `Invoice.LinkExpiresAt`, `Invoice.GenerateLink(utcNow)` with `GuardPending()`; `InvoiceRule` (`NotPending`) and `InvoiceRuleException`, as the Estimate's.
- **Application:** `Invoices/GenerateInvoiceLink/` (command, handler, result); `IInvoiceRepository` (find tracked, save: `Saved` or `ChangedElsewhere`); `IInvoiceLinkBuilder`; `InvoiceErrorCodes.NotPending` = `invoice.not_pending` and `InvoiceError`; `IInvoiceReader.GetAsync(id, asOf, …)`; `InvoiceDetails` gets `Link` and `LinkExpiresAt` (last, with defaults, so the existing constructions don't change).
- **Infrastructure:** two columns and the unique index `IX_Invoices_LinkToken` in `InvoiceConfiguration`; the migration `AddInvoiceLink` (after `AddInvoices`); `InvoiceRepository`; `InvoiceReader` fills `link` while it works.
- **Api:** one action on `InvoicesController`; `InvoiceResponse` gets `link` and `linkExpiresAt`; `ErrorCodes.InvoiceNotPending`; `openapi.json` and the generated client.

## 2. Data flow
**Generate link** (`POST /api/invoices/{id}/link`, no body):
1. The handler loads the Invoice, tracked, through the isolation filter. A missing and another Provider's Invoice give the same `404 resource.not_found`. No access token → `401`.
2. The clock is read once (`TimeProvider`).
3. `Invoice.GenerateLink(utcNow)`: a status other than Pending (Rejected, Paid, Canceled) throws `InvoiceRuleException(NotPending)` → `400 validation.failed` with `invoice.not_pending` on `id`, nothing saved. Otherwise:
   - **no token yet:** a new token, `LinkExpiresAt` = now + 7 days;
   - **a token without `LinkExpiresAt`** (after Move to Active, 5.4): the same token, now + 7 days;
   - **the link still works:** nothing changes;
   - **the link has expired** (`utcNow >= LinkExpiresAt`): the same token, now + 7 days.
   The number, the status, the Line items and `Version` never change.
4. One save only when something changed. The answer is `200` with the Invoice read back at the same moment: the body of `GET`, with `link` = `{Client:BaseUrl}/i/{token}` and `linkExpiresAt`. `Cache-Control: no-store`.
5. A lost save (`UPDATE … WHERE Version = @read AND LinkToken = @read` matched no row) reads the Invoice again: a Pending Invoice whose link now works → `200` with it (a double tap gets the one token saved); gone → `404`; otherwise `409 resource.changed_elsewhere`, no repeat.

**Read** (`GET /api/invoices/{id}`):
- `link`: the full URL while `now < linkExpiresAt`, otherwise null (never generated, or expired);
- `linkExpiresAt`: as stored, also after it passed; null when never generated.

The Invoice has no "create answer" of its own: it is made by the Customer's approval, whose answer is the Customer's view (5.1-T1). So the card's "and the create answer" means only `GET` and the Generate answer.

**Public route, fixed now, built in 5.9:** the page is `/i/{token}`; its data `GET /api/public/invoices/{token}`. The token is unique (the index).

| Endpoint | Success | Errors |
| --- | --- | --- |
| `POST /api/invoices/{id}/link` | `200`, the Invoice with `link` and `linkExpiresAt` | `400 invoice.not_pending` on `id`; `401`; `404`; `409` |
| `GET /api/invoices/{id}` | `200`, + `link`, `linkExpiresAt` | `401`; `404` (unchanged) |

## 3. Alternatives

### A. How the token generator and the link rules are shared
#### Option A: The Invoice uses `EstimateLinkToken` and `EstimateRules.LinkLifetime` / `IsLinkWorking` as they are
- **Pros:**
  - No change to 4.6-T1's code; one place for the token's shape and the 7 days.
  - The precedent of 5.1-T1: `InvoiceRules` says "the Line item and money rules are the Estimate's", and `InvoiceConfiguration` uses `EstimateRules.QuantityMax`.
- **Cons:**
  - The names say "Estimate" on an Invoice.
#### Option B: Move them to a shared `CustomerLink` (token, 7 days, works) and rename the callers
- **Pros:**
  - Neutral names.
- **Cons:**
  - Touches about ten files of 4.1–4.8 (the Estimate, its configuration, the public reader, the redactor, their tests) for a rename only, and makes this PR larger.

### B. The Invoice link URL
#### Option A: A new port `IInvoiceLinkBuilder`, implemented by `ClientLinkBuilder`
- **Pros:**
  - The card: "the link builder from 4.6-T1 also builds the Invoice link"; one class, one `Client:BaseUrl`; each port says what its caller needs, as `IEstimateLinkBuilder`.
- **Cons:**
  - One more interface and registration.
#### Option B: Add `InvoicePageLink` to `IEstimateLinkBuilder`
- **Pros:**
  - No new interface.
- **Cons:**
  - The Invoice code would depend on an Estimate port.

### C. The repository for Generate
#### Option A: A small `IInvoiceRepository` (find tracked, save)
- **Pros:**
  - The same shape as `IEstimateRepository`; 5.7 (edit) and 5.5 (status changes) need it anyway.
- **Cons:**
  - A new port and class.
#### Option B: Load and save through `IJobRepository` (it already loads the Invoice with the Job)
- **Pros:**
  - No new port.
- **Cons:**
  - Generate would load the Job and its Visits for one Invoice row, and a Job's save result names Job races.

## 4. Chosen approach and why
1. **Sharing: Option A, reuse as they are.** **Reason:** the prompt asks to reuse, the 5.1-T1 precedent already does it, and a rename is a separate, larger change. If the team wants neutral names, a later refactor renames both at once.
2. **Link URL: Option A, `IInvoiceLinkBuilder`.** **Reason:** the card; the address comes only from configuration, as the Estimate's.
3. **Repository: Option A, `IInvoiceRepository`.** **Reason:** the same shape as the Estimate; a lost save clears the tracked entities so the read again sees the row as it is now.
4. **Decisions taken before this note (they win over the card's words):**
   1. **Rejected too:** only a **Pending** Invoice gets a link. Rejected, Paid and Canceled → `400 validation.failed` with `invoice.not_pending` on `id`, as a Not approved Estimate gets `estimate.not_draft` (the Provider revises it first, 5.11). Rejected is tested next to Paid and Canceled.
   2. **The public side is only the URL now:** the builder makes `{Client:BaseUrl}/i/{token}`; no `GET /api/public/invoices/{token}`, no page, no nginx change (5.9).
   3. **Races:** Edit and the status changes of an Invoice don't exist yet (5.7, 5.5), so the lost race is tested as 4.6-T1 does it: another save raises the Invoice's `Version` between the load and the save (Infrastructure, two contexts on SQL Server; Application, the save answers `ChangedElsewhere`). A double tap is pinned the same way. No Api test of the 409: it would need a save to land between another request's load and save, which an HTTP test hits only by timing.
   4. **No manual check:** the Api tests run the whole flow through real HTTP and SQL Server.
5. **Other choices, as 4.6-T1:**
   - **No `version` on Generate:** the link always shows the latest Invoice; repeating is safe.
   - **Token storage:** as it is (not hashed), because `GET` must show the link again; never logged; `no-store`.
   - **`LinkToken` is a concurrency token:** the second of two first Generates fails `WHERE LinkToken IS NULL`, reads again and answers the token that won.
   - **The migration `AddInvoiceLink`:** `LinkToken varchar(22) COLLATE Latin1_General_BIN2 NULL` with the unique index `IX_Invoices_LinkToken` (EF Core filters it on `IS NOT NULL`), `LinkExpiresAt datetimeoffset NULL`; existing Invoices get null. `has-pending-model-changes` reports none.
   - **Delete job** (5.1-T1, a Pending Invoice) deletes the row and its token with it; no change.
6. **Tests** (every new test fails on an assertion or a stub, never on a compile error):

| Card point / decision | Test | Project |
| --- | --- | --- |
| First Generate → token, 7 days | `GenerateLink` on a Pending Invoice sets a 22-character `[A-Za-z0-9_-]` token and now + 7 days; number, status, items, `Version` unchanged | Domain |
| | `POST …/link` → `200`, `no-store`, `link` = `https://app.example.com/i/{token}`, `linkExpiresAt` = clock + 7 days, the same body as `GET`; `number`, `status`, `items`, `version` unchanged | Api |
| Second call while it works → the same | `GenerateLink` again (also at 7 days minus a tick) returns false and changes nothing | Domain |
| | the handler saves nothing and answers the Invoice | Application |
| | a second `POST` → the same body | Api |
| After 7 days → same token, new 7 days | at exactly `LinkExpiresAt` and later: same token, now + 7 days | Domain |
| | the stored time moved back 7 days: `POST` → same `link`, new `linkExpiresAt`, same `number`, `status`, `version` | Api |
| Without `LinkExpiresAt` → same token, new 7 days | an Invoice with a token and no time (set with SQL, as 5.4 will leave it): same token, now + 7 days | Api |
| Pending only: Rejected, Paid, Canceled → `400 invoice.not_pending` | `GenerateLink` throws `InvoiceRuleException(NotPending)` and changes nothing (`[Theory]` of the three) | Domain |
| | the handler returns `invoice.not_pending` on `id` and saves nothing | Application |
| | `POST` for each (status set with SQL) → `400` with `invoice.not_pending` on `id`, no token stored, `version` unchanged (`[Theory]`) | Api |
| Read: `link` null before and after expiry, filled while it works; `linkExpiresAt` stays | `GET` before Generate: both null; 7 days later: `link` null, `linkExpiresAt` the old value | Api |
| | the reader gives the full URL before expiry and null after, the time as stored; the read at a given moment uses that moment | Infrastructure (SQL Server) |
| Double tap → one token, both `200` | two contexts make the first link at once: one save wins, the other is `ChangedElsewhere` | Infrastructure (SQL Server) |
| | a lost save whose Invoice now has a working link → `Generated` with it | Application |
| Lost race (decision 3) → `409` | the Invoice's `Version` raised between the load and the save → `ChangedElsewhere`, no token stored | Infrastructure (SQL Server) |
| | a lost save with no working link after it → `ChangedElsewhere`, no repeat; gone → `NotFound` | Application |
| Isolation → `404`; no token → `401` | another Provider's Invoice and a missing id give the same `404`; the owner's Invoice has no token | Api |
| | no access token → `401` | Api |
| | missing → `NotFound`, no save | Application |
| Tokens unique and not guessable | two Invoices of one Provider get different links | Api |
| | a second Invoice with the same token is refused; tokens that differ only in case are two tokens | Infrastructure (SQL Server) |
| Link URL | `ClientLinkBuilder.InvoicePageLink` builds `{BaseUrl}/i/{token}` (a trailing `/` ignored), refuses an empty token | Infrastructure |
| Migration | existing Invoices get null link fields; the column types, the collation and the filtered unique index; Down removes them | Infrastructure (SQL Server) |

   The token's shape and randomness are already pinned by `EstimateLinkTokenTests`; the Invoice reuses it, so no copy of those tests.

## 5. Risks and impact
1. **Changes to 5.1-T1's code:** `Invoice` (two properties, two methods), `InvoiceConfiguration` (two columns, an index), `InvoiceReader` (a builder and a clock), `InvoiceDetails` and `InvoiceResponse` (two fields), `InvoicesController` (one action), `GetInvoiceQueryHandler` unchanged. `AddInvoicesMigrationTests` lists the Invoices columns: that existing test changes with the two new names, as 4.6-T1 changed `AddEstimatesMigrationTests`.
2. **Response shape:** `GET /api/invoices/{id}` gets two properties; the generated client gets them; no screen uses them until 5.3-T2.
3. **A database copy:** as 4.6-T1, the working links of Pending Invoices are in it. From 5.9/5.10 such a link opens the Customer's Invoice and Pay; it never opens the Provider's account.
4. **Logs:** `EstimateLinkTokenRedactor` hides only `/api/public/estimates/{token}`. No public Invoice route exists in this task, so no token reaches a log path now; 5.9 must add `/api/public/invoices/{token}` to the redactor (in `deferred-work.md`).
5. **The new concurrency token:** once 5.5/5.7 change Invoices, a first Generate saved between their load and save makes them lose (`409`), as for the Estimate. Nothing changes an Invoice today.
6. **Move to Active (5.4-T1):** it must clear `LinkExpiresAt` and keep `LinkToken`; Generate already handles that case and the Api test pins it with SQL.
7. **Migration merge:** `AddInvoiceLink` changes `AppDbContextModelSnapshot`; a branch that adds another migration after `AddInvoices` (5.2, 5.5) regenerates the snapshot when merged second.
8. **CI:** commit (A) fails on purpose, so its PR is not merged before the code PR.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0 (`TimeProvider`), EF Core 10.0.14 (one migration), SQL Server 2022 / Azure SQL Database.
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14 (the client is regenerated), Angular 22.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements (decided by Roman, 8 Dec 2026):** the card lists only Paid and Canceled as refused; `InvoiceStatus` also has Rejected (5.1-T1), so Rejected is refused too, with the same `invoice.not_pending` (decision 1).
- **Future considerations:** a Rejected Invoice the Provider revises (5.11) becomes Pending again; should it get a new 7 days at once, as a revised Estimate does (4.11)?

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 1 h 15 min.**

- Compared with 4.6-T1 (estimated 3 h, **actual 1 h 35 min**: the same endpoint, the token and its race, a migration, plus the Cancel and Move to Active change) and 5.1-T1 (estimated 1 h 45 min, **actual 1 h 15 min**). This task reuses the token, the rules and the builder, and has no Cancel or Move to Active change, but adds a repository and a rule exception: about 0.8 times 4.6-T1.
- stubs and failing tests – 0.5 h;
- Domain, Application, Infrastructure, Api, migration – 0.3 h;
- regenerate, checks, both reviews, the note – 0.45 h.

**PR size** (the limit is 1,000 lines a PR), two PRs, one per commit:
- **PR A (this note, stubs, failing tests):** about 950 lines: note ~190, stubs ~130 (the Domain members and rule types, the command, handler and result, the two ports, `InvoiceRepository`, the reader overload, the DTO fields, the empty action, the error code), tests ~630 (Api ~230, Infrastructure ~200 with the migration test ~70 and the builder ~15, Domain ~90, Application ~110). 4.6-T1's PR 1 was +1,611; this one stays under the limit with `[Theory]` for the statuses and the 4.6-T1 Api helpers.
- **PR B (the code):** about 350 lines by hand (Domain ~40, Application ~110, Infrastructure ~110 with the migration's `Up`/`Down` ~50, Api ~50) and ~60 of `openapi.json` and the generated client, plus the bmad-build spec (~100) and this note's progress, **plus about 1,080 generated lines of the migration (the Designer file ~1,060, the snapshot ~20)**, so about **1,600 in all, about 500 without the generated migration**. 4.6-T1's PR 2 was +1,277 with 899 generated. Suggest the reviewers skip `*.Designer.cs`, the snapshot, `openapi.json` and `api-client.ts`.

## 9. Progress
### 5.3-T1, steps 3–5 (failing tests, build, checks)
- **2026-12-08, done** as in section 4, on `task/invoice-link-api-#480`, in two commits: (A) this note, the stubs and the failing tests (`f4d90706`); (B) the code, the `AddInvoiceLink` migration, `openapi.json` and the regenerated client, the review fixes, the bmad-build spec, the recompiled Epic 5 context, the deferred work and the rules lines.
- **Tests:** the 43 failing tests of commit A pass as written (Domain 10, Application 10, Infrastructure 14, Api 9). Added in B from the reviews: 2 Application tests (a clock that moves between readings still answers the link; a Generate while the link works on an Invoice deleted before the read is not found) and the `invoice.not_pending` text in `error-messages.spec.ts`. Server 2,974 passed (Architecture 21, Domain 680, Application 928, Infrastructure 517, Api 828), 11 skipped as before; client 3,329 passed.
- **Existing code and tests changed:** `ClientLinkBuilder` (the Estimate and Invoice page links share one private step; the Estimate link is unchanged); `InvoiceReader` takes the link builder and the clock; `AddInvoicesMigrationTests` (the link columns are no longer Estimate-only and must have the Estimate's types; the unique-index list has `IX_Invoices_LinkToken`); the Estimate helper `ReadInvoiceAsync` passes the builder; the Invoice property list in `JobsControllerTests.Invoices.cs` has `link` and `linkExpiresAt`.
- **Migration:** `20261208114021_AddInvoiceLink`: `LinkToken varchar(22) COLLATE Latin1_General_BIN2 NULL` with the filtered unique index `IX_Invoices_LinkToken`, and `LinkExpiresAt datetimeoffset NULL`; existing Invoices get nulls; `Down` drops both and the index; `has-pending-model-changes` reports none.
- **Client:** `invoice.not_pending` → "Only a pending invoice can get a link." in `error-messages.ts` (the map must cover every generated code; 5.3-T2 may reword it).
- **Reviews:** bmad-build review (3 layers, 22 findings) and bmad-review (3 lenses, 16 findings): fixed within scope (the two Application tests, the 409 remarks, the error text and its test, a comment wrap, the deferred entry's wording); deferred to `deferred-work.md`: the log redaction of `/api/public/invoices/{token}` for the Customer's Invoice page (tracker 5.9, `epics.md` 5.10). Kept by design: a link on a non-Pending Invoice while its time runs, `LinkToken` as a concurrency token, the Estimate-named link rules.
- **Story numbers:** the code and this note follow card #480 (Story 5.3, 5.3-T2, 5.4-T1, 5.9); `epics.md` on this branch numbers the same stories one higher (5.3 is the out-of-MVP Photos story).
- **Not changed:** `npm audit --audit-level=high` reports 1 critical (cross-spawn) and 9 moderate in packages this task does not touch, as in 5.1-T1.
- **Manual check:** none, as decided: the Api tests run the whole flow through real HTTP and SQL Server.
- **PR size:** PR A +1,218 / −13 (note 164, stubs 266, tests 788), over the estimate of about 950 and the 1,000 limit: the tests were longer than estimated. PR B about +1,800: about 1,070 generated by the migration (Designer and snapshot), about 200 of `openapi.json` and the client, about 300 of code and tests by hand, and the BMAD files.
- **Actual:** about 35 min (2026-12-08, 13:25–14:00), including the note's stop and both reviews; the estimate was about 1 h 15 min.
- **2026-12-08, addition for the Invoice screen (card #256, updated on 8 Dec):** `GET /api/invoices/{id}` and the Generate link answer now have `jobDescription` (the Job title, read live through the Job's filter) and `company` (the company block, read live from the profile), as the Estimate read, with the existing `EstimateCompany` and `EstimateCompanyResponse` types reused; no `IgnoreQueryFilters`, no migration. 2 new tests (Infrastructure: the values, both follow a Job and a profile edit, no logo is null, another Provider is a miss; Api: the same through HTTP, the Generate link answer, 404 for another Provider). Server 2,976 passed (Architecture 21, Domain 680, Application 928, Infrastructure 518, Api 829), 11 skipped; client 3,329 passed. About +215 / −47 lines in 14 files, 15 of them generated (`openapi.json`, `api-client.ts`).
