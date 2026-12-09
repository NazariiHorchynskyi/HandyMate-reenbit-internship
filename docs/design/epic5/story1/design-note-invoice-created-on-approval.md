# Design Note: 5.1-T1. The Invoice is created when the Customer approves the Estimate (server)
**Task:** [5.1-T1 Invoice created automatically when the Estimate is approved (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/463) (Story 5.1: "Invoice created automatically when the Estimate is approved")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-07

## 1. What this touches
The Customer's approval from the link (`POST /api/public/estimates/{token}/approve`, 4.8-T1) also makes the Job's Invoice: **Pending**, `Version` 0, the Provider's next number `I-0001`, created today in the Provider's time zone, and a copy of the Estimate (Line items, tax name and rate, subtotal, tax, total, the Customer's name and phone, the Job's address), all in the same save as the answer and its `EstimateApproved` event. A Reject makes nothing. Two reads: `GET /api/invoices/{id}` and the Job's `invoice` summary in `GET /api/jobs/{id}`. Server only, tests first; the client is only regenerated.

**Base branch:** `origin/feature/4.12-estimate-canceled-with-its-job` (contains `d9d62e44`, 4.12-T1, and 4.8-T1). Not 4.10-T1 (the email outbox).

- **Domain:** `Invoice` (`IProviderOwned`), `InvoiceLineItem` (owned), `InvoiceStatus`, `InvoiceRules` (the number format, `I-` + 4 digits); `Provider.LastInvoiceNumber` and `TakeNextInvoiceNumber()`; `Job.Invoice` (loaded on request, as `Job.Estimate`); **changes to others' code:** `JobRules.CanBeDeleted` and `Job.CanBeDeleted` take the Invoice's status (decision 3).
- **Application:** `AnswerEstimateCommandHandler` makes the Invoice on Approve; `IPublicEstimateRepository` gets `FindInvoiceSourceAsync` and `AddInvoice`; `Invoices/GetInvoice/` (query, handler), `IInvoiceReader`, `InvoiceDetails`, `InvoiceSummary`; **`JobDetails` gets `Invoice`** (last parameter, default null, so the existing constructions don't change).
- **Infrastructure:** `InvoiceConfiguration`, `Providers.LastInvoiceNumber`, the migration `AddInvoices`; `PublicEstimateRepository` (the two new methods, and two more lost-save cases); `InvoiceReader`; **`JobRepository`**: `FindAsync` loads the Invoice, `Remove` deletes a Pending one, `GetAsync` adds the summary and the delete facts.
- **Api:** `InvoicesController` (`GET /api/invoices/{id}`), `InvoiceResponse`, `InvoiceItemResponse`, `InvoiceSummaryResponse`; `JobResponse` gets `invoice`.
- **Client:** `openapi.json` and the generated client only.

**Decided before this note (they win over the card's words):**
1. **Open 1, approved again while the Job has an Invoice** (approved, Cancel job, Move to Active, approved again): the answer and its event are saved; the existing Invoice stays as it is. No second Invoice, no number used, no 500.
2. **Open 2, a Provider's save at the same moment:** accepted. The Provider row's version refuses one of the two saves, so the Customer hears `409 resource.changed_elsewhere` once (as with a new Estimate number today), the page shows "just updated", and the Customer approves again. No retry loop (section 5).
3. **Delete job with a Pending Invoice** (the card misses it): after Cancel job and Move to Active the Job has a Draft Estimate and a Pending Invoice. Story 3.6 and UX-DR40 say such a Job can be deleted. So `JobRules.CanBeDeleted` allows a Pending Invoice, `hasDraftDocuments` is true with it, and `JobRepository.Remove` deletes the Invoice and its Line items with the Job in the same save. Its number is never used again (FR40).
4. **Isolation:** `Invoice` is `IProviderOwned`, so the isolation filter and the save guard cover it with no new code. The public approve makes it inside `PublicEstimateRepository`, after the existing `ActAsProvider`, with filtered queries only: no new `IgnoreQueryFilters` caller; the architecture test lists stay as they are.

## 2. Data flow
**Approve** (`POST /api/public/estimates/{token}/approve`, body `{ version }`), the 4.8-T1 flow with two steps added:
1. The checks of 4.8-T1, in the same order: the token shape, the lookup (tracked, `ActAsProvider`), Canceled, already answered, the link, a stale version. Any refusal returns before step 2: nothing is loaded for the Invoice, no number is taken.
2. **New, Approve only:** `FindInvoiceSourceAsync(estimate)` loads, tracked and through the isolation filter (now acting as the Estimate's Provider), the Provider and the Job with its Invoice. Missing (the Job was deleted after the lookup) → the lost-save path: `404 estimate.link_expired`, as the read answers for a deleted Estimate.
3. `estimate.Approve(now, timeZoneId)` → the event, added.
4. **New:** if `job.Invoice` is null, `Invoice.CreateFromEstimate(provider, job, estimate, now)` checks everything, then takes `provider.TakeNextInvoiceNumber()` (raises `LastInvoiceNumber` and the Provider's `Version`), copies the Estimate and attaches itself to the Job; added. If the Job has an Invoice, nothing (decision 1).
5. **One save:** the Estimate (UPDATE … WHERE Version), the event, the Provider (UPDATE … WHERE Version), the Invoice and its Line items (INSERT). One transaction: any failure stores nothing and uses no number.
6. A lost save goes to the 4.8-T1 lost-save path, which reads the row as it is now: another answer won → `409 estimate.already_answered`; a Provider's save won → `409 resource.changed_elsewhere` (decision 2); the Estimate or Job gone → `404`. New lost-save causes, all with the tracked entities cleared: a second Invoice for the Job or a repeated number (unique index, SQL 2601/2627), the Job gone (foreign key, 547).
7. `200` with the Customer's view, as today; the view doesn't mention the Invoice (Story 4.10).

**Reject:** unchanged; step 2 and 4 don't run.

**Read `GET /api/invoices/{id}`:** one no-tracking query through the isolation filter: id, `jobId`, number, status, `createdOn`, `customerName`, `customerPhone`, `address`, Line items by Position, `subtotal`, `taxName`, `taxRate`, `tax`, `total`, `version`. Missing or another Provider's → the same `404` as an Estimate.

**Read `GET /api/jobs/{id}`:** `invoice` (`id`, `number`, `status`, `createdOn`, `total`, `version`) from a query of its own, as `estimate`; null when none. `canBeDeleted` and `hasDraftDocuments` use the Invoice's status too (decision 3).

**Delete job:** `GuardDelete` (lock, then `CanBeDeleted` with the Invoice) → `Remove` deletes the Pending Invoice (its Line items are owned), the Draft Estimate and the Job in one save.

## 3. Alternatives

### The Invoice's data: a copy, a shared table, or worked out from the Estimate
#### Option A: Its own tables (`Invoices`, `InvoiceLineItems`) with a copy of the Estimate's values
- **Pros:**
  - The card: "a copy, never a calculation"; later changes to Settings, My Items, the Customer or the Estimate never change it; 5.2 (an Invoice with no Estimate) and 5.7 (edit the Invoice) need its own rows anyway.
- **Cons:**
  - Two tables close to the Estimate's; the shared maths is 5.2's task.
#### Option B: One `Documents` table with a type column
- **Pros:**
  - One table.
- **Cons:**
  - Changes Epic 4's working model and migrations; mixed statuses and rules in one entity.
#### Option C: No Line items of its own; read them from the Estimate
- **Pros:**
  - No copy.
- **Cons:**
  - Breaks the card and FR37 (the Invoice is edited on its own later) and 5.2 (no Estimate).

### Where the Invoice is made
#### Option A: In the Domain, `Invoice.CreateFromEstimate`, called by the handler in the same save
- **Pros:**
  - The same shape as `Estimate.Create` (checks first, then the number, then attach to the Job); the Domain refuses a second Invoice; testable without a database.
- **Cons:**
  - The handler needs the Provider and the Job tracked: one more query on Approve.
#### Option B: Inside `Estimate.Approve`
- **Pros:**
  - One call.
- **Cons:**
  - `Approve` would need the Provider and the Job; mixes the answer with billing.
#### Option C: Later, from the `EstimateApproved` event (a background step)
- **Pros:**
  - Decoupled.
- **Cons:**
  - Two saves: an approved Estimate could exist without its Invoice; the project has no event handling (4.10-T1's outbox is for email).

### The link from the Invoice to the Estimate
#### Option A: No `EstimateId`; the Invoice belongs to the Job (unique index on `JobId`)
- **Pros:**
  - Deleting a Draft Estimate on a Job with a Pending Invoice (after Cancel and Move to Active) needs no rule; 5.2's Invoice has no Estimate either; nothing reads it.
- **Cons:**
  - Which Estimate it came from is not stored (it is the Job's one Estimate).
#### Option B: A nullable `EstimateId` foreign key
- **Cons:**
  - A Draft Estimate delete would break the key (a 500) unless new rules are added; nothing needs it now.

## 4. Chosen approach and why
1. **Data: Option A, its own tables with a copy.** `Invoice` has the Estimate's columns but no link fields or answer: `Id`, `ProviderId`, `JobId`, `Number` (`varchar(20)`), `Status`, `CreatedOn`, `CustomerName`, `CustomerPhone`, `Address`, `TaxName`, `TaxRate`, `Subtotal`, `Tax`, `Total`, `Version` (a concurrency token, 0). `InvoiceLineItem` is owned (its own id, Position, name, unit price, type, tax status, quantity; `CK_InvoiceLineItems_Quantity` 1–999). `InvoiceStatus` (Pending, Rejected, Paid, Canceled, as in `epics.md`; only Pending is used now) is stored by name with `CK_Invoices_Status`. Unique indexes `IX_Invoices_JobId` (one per Job) and `IX_Invoices_ProviderId_Number`. Foreign keys as the Estimate's: the Provider (Cascade), the Job (Restrict: removed on purpose by `JobRepository.Remove`).  
   **Reason:** the card, FR37 and 5.2/5.7; the same shapes as 4.1-T1 keep it easy to review. The copy comes from the Estimate (what the Customer approved), not live from the Customer or the Job.
2. **The number: `Provider.TakeNextInvoiceNumber()`**, its own counter `Providers.LastInvoiceNumber` (default 0), raising the Provider's `Version` as `TakeNextEstimateNumber` does.  
   **Reason:** the card; one save, so a refused or failed approval uses no number; the version stops two saves from using one number.
3. **`CreatedOn`:** today in the Provider's time zone at the approval moment (the clock read once by the handler), so it equals the Estimate's `ApprovedOn`. "Due on receipt" is not stored.
4. **Where it is made: Option A, `Invoice.CreateFromEstimate(provider, job, estimate, utcNow)`.** It refuses (before taking a number) an Estimate that is not Approved, a Job, Estimate and Provider that don't belong together, and a Job that already has an Invoice. The handler checks `job.Invoice is null` first (decision 1), so the refusal is only a guard.
5. **No link to the Estimate: Option A.**
6. **Reads:** `GET /api/invoices/{id}` as `GET /api/estimates/{id}` but without the company block, the Job description or the link (the Invoice screen, 5.4, adds what it needs). The Job's `invoice` as `estimate`.
7. **Decisions 1–4 of section 1**, with decision 3's changes: `JobRules.CanBeDeleted(status, estimateStatus, invoiceStatus = null)`: not locked, the Estimate missing or a Draft, **and the Invoice missing or Pending**; `Job.CanBeDeleted` passes `Invoice?.Status`; `JobRepository.FindAsync` includes the Invoice; `Remove` removes it; `GetAsync` sets `hasDraftDocuments` when the Estimate is a Draft or the Invoice is Pending. `Job.CarryStatusToDocuments` doesn't change: Cancel job leaves the Invoice Pending (5.4).
8. **The tests** (they fail on an assertion or a stub; the Estimate Edit and Delete test and the architecture tests pass at once, they pin existing behaviour):
   - **Domain:** `InvoiceTests`: the copy (2 items, one Taxable: same items with new ids, tax, totals, Customer, address; Pending; version 0); `I-0001` then `I-0002`, and the Estimate counter is separate; `CreatedOn` at 11:30 PM in Los Angeles (07:30 UTC the next day) is the Los Angeles day; refusals (not Approved, Job has an Invoice, another Provider's Job) take no number. `InvoiceRulesTests` (format). `JobRulesTests`: `CanBeDeleted` with each Invoice status (`[Theory]`). `JobTests`: a Job with a Draft Estimate and a Pending Invoice can be deleted.
   - **Application:** `AnswerEstimateCommandHandlerTests`: Approve adds one Invoice before the one save; Reject and every early refusal load no source and add none; a Job with an Invoice gets the answer saved and no second Invoice; a missing source → `link_expired`, nothing saved. `GetInvoiceQueryHandlerTests`.
   - **Infrastructure on SQL Server:** the approve through `PublicEstimateRepository` saves the answer, the event, the Invoice with its items and `LastInvoiceNumber` 1 in one save; a Provider saved between the load and the save → `ChangedElsewhere` and nothing stored (Estimate Draft, no event, no Invoice, `LastInvoiceNumber` 0); a second Invoice for the Job saved meanwhile → `ChangedElsewhere`, no 500. `InvoiceReader`: fields and items order; another Provider's → null. `JobRepository`: the summary null then filled; a Draft Estimate with a Pending Invoice → `canBeDeleted`, `hasDraftDocuments`; `Remove` deletes the Invoice and its items. The model: the Invoice's `Version` token. `AddInvoicesMigrationTests`: the columns and types, the checks, the indexes, the foreign keys' delete actions, `LastInvoiceNumber` 0 on an existing Provider, Down removes it all.
   - **Api** (real HTTP and SQL Server): approve a Draft with 2 items, one Taxable → the Job's `invoice` filled (null before), `GET /api/invoices/{id}` has the copied fields; two Jobs → `I-0001`, `I-0002`, another Provider → `I-0001`; `createdOn` at 11:30 PM in Los Angeles; Settings tax rate and a My Items price changed afterwards → the Invoice is the same; no Invoice and no number used after Reject, already answered, stale version, Canceled, expired link (`[Theory]`); two approvals at once → one 200, one 409, one Invoice; approved again after Cancel and Move to Active → 200, the same Invoice, no number used, then **Delete job** → 204 and the Invoice 404 (decision 3); another Provider's Invoice id → 404; the Estimate's Edit and Delete after the approval → `400 estimate.not_draft`.
   - **Architecture:** no change: the `ActAsProvider` and unfiltered-reader lists stay; the isolation model tests cover `Invoice` by its interface.

## 5. Risks and impact
1. **Decision 2, a Provider's save at the same moment:** the approval and any save that raises the Provider's `Version` (a profile or tax edit, a new Estimate number) can't both win. If the Provider's wins, the Customer hears `409 resource.changed_elsewhere` once and approves again; if the approval wins, the Provider's save hears the usual "changed on another device". Both are rare (seconds) and recoverable; no retry loop.
2. **Two approvals at once:** the Estimate's version refuses the second (`409 estimate.already_answered`); if the second reaches the Invoice insert first, the unique index refuses it, handled as a lost save, not a 500.
3. **Changes to others' code** (Stories 3.4, 3.6, 3.1): `JobRules.CanBeDeleted` gets a third parameter with a default, `JobDetails` a last parameter with a default, `JobRepository.FindAsync` loads one more row; the existing tests and constructions don't change. `Provider` gets one counter.
4. **Data integrity:** the Invoice's Line items are a copy, so a change in My Items, Settings or the Customer never changes them; the Estimate can still be deleted while Draft (after Move to Active) and the Invoice stays (no foreign key to it).
5. **Not handled yet (later stories):** Cancel job leaves the Invoice Pending (5.4); a Job whose Estimate was deleted after the Invoice can get a new Estimate, and its approval makes no second Invoice (5.2 adds "no Estimate once an Invoice exists"); the Customer's page doesn't mention the Invoice (4.10).
6. **Migration merge with 4.10-T1:** its `AddEstimateEventEmail` and this `AddInvoices` both change `AppDbContextModelSnapshot`; whoever merges second regenerates the snapshot (or re-adds their migration). No column conflicts.
7. **Contract:** `JobResponse.invoice` is a new field (null until an approval); the generated client gets it; no screen uses it until 5.1-T2.
8. **Performance:** one more query on Approve (the Provider and the Job with its Invoice, by keys) and one on the Job read.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core Web API, EF Core 10.0.14, SQL Server 2022 (Testcontainers.MsSql 4.16.0).
- xUnit 2.9.3, NSubstitute 6.2.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- NSwag 14 (the client is regenerated), Angular 22.

## 7. Questions for the BA/QA intern
- **Requirements (decided by Roman, 7 Dec 2026):** the card lists `InvoiceStatus` as Pending, Paid, Canceled; `epics.md` (7 Dec) lists Pending, **Rejected**, Paid, Canceled (Stories 5.11, 5.12). `InvoiceStatus` gets all four, as in `epics.md`, so the database check needs no migration in 5.11; only Pending is used now.
- **Future considerations:** after Cancel job and Move to Active, the Job keeps the Pending Invoice and its Estimate is a Draft again; approving it again changes nothing on the Invoice (decision 1). Should the Invoice then follow the new Estimate (5.4/5.7)?

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 1 h 45 min.**

- Compared with 4.8-T1 (estimated 2–2.5 h, **actual 1 h 20 min**: two write endpoints, a table and three columns in one migration, a race) and 4.12-T1 (estimated 1 h, **actual 45 min**: tests and a small refactor). This task has two tables and a column in one migration, one read endpoint, a Job summary, the approve change with two races and the delete side, so about 1.3 times 4.8-T1.
- stubs and failing tests – 0.6 h;
- Domain, Application, Infrastructure, Api, migration – 0.5 h;
- regenerate, checks, both reviews, the note – 0.6 h.

**PR size** (the limit is 1,000 lines a PR), two PRs, one per commit:
- **PR A (this note, stubs, failing tests):** about 1,050 lines: note ~170, stubs ~200 (the Domain types with their final signatures, the port methods, the read models and DTOs, the empty controller action), tests ~680 (Api ~280, Infrastructure ~220 with the migration test ~70, Domain ~120, Application ~60). Kept near the limit with `[Theory]` and shared helpers; 4.8-T1's was +1,803.
- **PR B (the code):** about 550 lines by hand (Domain ~150, Application ~60, Infrastructure ~200 with the configuration, Api ~60, the migration's `Up`/`Down` ~80) plus about 300 of `openapi.json` and the generated client, **plus about 1,000 generated lines of the migration (the Designer file ~950, the snapshot ~60)**, so about **1,850 in all, about 550 without the generated files**, as 4.8-T1 (+2,300, about +800 without them). Suggest the reviewers skip `*.Designer.cs`, the snapshot, `openapi.json` and `api-client.ts`.

## 9. Progress
### 5.1-T1, step 3 (build)
- **2026-12-07, done** as in section 4, in two commits: (A) this note, the stubs and the failing tests (`e8369310`); (B) the code, the `AddInvoices` migration, `openapi.json` and the regenerated client, the review fixes, the bmad-build spec, the deferred work and the rules lines.
- **Tests:** the 37 failing tests of commit A pass (Domain 14, Application 4, Infrastructure 9, Api 10). Added in B from the reviews (Infrastructure): a repeated Invoice number is a lost save that stores nothing; a Job deleted between the load and the save is a lost save with no Invoice; a Job whose only document is a Pending Invoice can be deleted and `hasDraftDocuments` is true. Server 2,806 passed, 11 skipped as before; client 3,223 (the 12 Job fixtures got `invoice: undefined`).
- **Changed during the build:** the Invoice's `CreatedOn` is the Estimate's `ApprovedOn` (not the day worked out again from the Provider's time zone), so the two days can never differ. The Job's and `JobResponse`'s `canBeDeleted` and `hasDraftDocuments` docs name the Pending Invoice; `InvoiceStatus.Canceled` points to Story 5.5; the `CarryStatusToDocuments` comment says the Invoice stays Pending until 5.5.
- **Reviews:** bmad-build review (16 findings) and bmad-review (14 findings): fixed within scope; deferred to `deferred-work.md`: after Cancel job and Move to Active, a second approval (of the edited Draft, or of a new Estimate after a delete) keeps the first Invoice's items, totals and day, and a Reject leaves that Invoice Pending (a BA question, section 7). Checked and kept: the `FK_Invoices_Jobs_JobId` arm of the lost save is a guard for another statement order; today the Estimate's own checks win, and the test pins the result.
- **Not changed:** `npm audit --audit-level=high` reports 1 critical (cross-spawn) and 9 moderate in packages this task does not touch (`package.json` and `package-lock.json` are unchanged).
- **Manual check:** none, as decided: the Api tests run the whole flow through real HTTP and SQL Server; the Job screen part is 5.1-T2.
- **Actual:** about 1 h 15 min (2026-12-07, 18:51–20:05), including the note's stop and both reviews; the estimate was about 1 h 45 min.
- **2026-12-08, review fix:** the Estimate stays locked while its Job has an Invoice (Story 5.1: "the Estimate can't be edited any more"): Edit, Delete and Revise answer `400 validation.failed` with the new `estimate.invoiced` on `id`, checked after the status (`Estimate.GuardNotInvoiced`, `EstimateRule.Invoiced`, `IEstimateRepository.JobHasInvoiceAsync` through the isolation filter); Generate link stays allowed; the edit and revise forms close to the Estimate screen on it, as on `estimate.not_draft`. Tests: Domain 2, Application 6, Api 2, client 4; server 2,939 passed, 11 skipped; client 3,332.
