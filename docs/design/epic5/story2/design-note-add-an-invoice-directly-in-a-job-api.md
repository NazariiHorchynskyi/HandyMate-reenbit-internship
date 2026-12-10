# Design Note: 5.2-T1. Add an invoice directly in a Job (server)
**Task:** [5.2-T1 Add an invoice directly in a Job (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/478) (Story 5.2: "Add an invoice in a Job without an Estimate")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-09

## 1. What this touches
A new endpoint, `POST /api/jobs/{jobId}/invoices` with `{ items }`, makes the Job's **Pending** Invoice without an Estimate: the next number `I-000N` from the Provider's Invoice counter (5.1-T1), `CreatedOn` today in the Provider's time zone, the Customer's name and first phone and the Job's address copied, the Line items and the tax from the Provider's current Settings, with the money stored. The answer is `201` with the Invoice read back (the body of `GET /api/invoices/{id}`). The same save also closes the gap left open by 4.5-T1: a Job with an Invoice now really refuses a new Estimate (`job.invoiced`), and an Estimate and an Invoice made at the same moment cannot both win. Both creates (Invoice and Estimate) also check the Job's `Version` in their save, without changing it (decision H), so a Job canceled or completed on another device after the status check is not given a document.

- **Domain:** `Invoice.Create(provider, job, customer, utcNow, items)` next to `CreateFromEstimate`; `InvoiceLineItem.Create`. The Line item checks and the money (`Estimate.Prepare`, `GuardItem` and the tax and totals step) move out of `Estimate` into one shared piece used by `Estimate.Create`, `Update`, `Revise` and `Invoice.Create`.
- **Application:** `Invoices/CreateInvoice/` (command, handler, result); the item validator becomes shared (`LineItemValidator` → one validator for both); a new port `IInvoiceRepository`; `IJobInvoiceReader` is deleted, as `CreateEstimateCommandHandler` already has the Job with its Invoice (`job.Invoice is not null`). `CreateEstimateCommandHandler` also tells an Invoice that won a race apart from a plain conflict.
- **Infrastructure:** `InvoiceRepository` (add, save with the lost-save cases); `NoJobInvoiceReader` is deleted and nothing replaces it. The Customer is read through the existing `ICustomerRepository`, which both creates now use instead of their own `FindCustomerAsync`. No migration: the tables, the unique index on the Job and the number index came with 5.1-T1.
- **Job version guard (decision H):** `IJobRepository.GuardVersion(job)` marks the tracked Job's `Version` as modified with the same value, so the save adds `WHERE Version = <read>` and raises nothing; called by `CreateInvoiceCommandHandler` and `CreateEstimateCommandHandler` before their save. Their lost-save re-read also tells a Job that was Canceled or Completed meanwhile (`job.locked`, `job.completed_locked`).
- **Api:** `InvoicesController.PostAsync`, `CreateInvoiceRequest`, the two new error codes in `ErrorCodes`, the Line item limits of `EstimateLimitsSchemaTransformer` also for the new request, `openapi.json`.
- **Client:** the regenerated client and `error-messages.ts` only: `invoice.estimate_exists` ("This job already has an estimate.") and `invoice.already_exists` ("This job already has an invoice."). The form, **Add invoice** and the `canAdd...` rules are 5.2-T2.
- **Not touched:** `JobResponse` (no new flags, decision B), the Invoice screen and link (5.3), Edit (5.7), Delete (5.8), Add from the list (5.6), cancel with the Job (5.4).

## 2. Data flow
**Create** (`POST /api/jobs/{jobId}/invoices`, body `{ items }`), the 4.1-T1 flow for the Estimate with an Invoice at the end:
1. The signed-in Provider and the Provider row are loaded; the Job is read through the isolation filter, with its Estimate and Invoice. Missing or another Provider's → `404 resource.not_found`; nothing else is asked.
2. The checks, in this order, each refusal returns before anything is saved and no number is used:
   1. Job Canceled → `400 validation.failed`, `job.locked` on `jobId`;
   2. Job Completed → `job.completed_locked` on `jobId`;
   3. the Job has an Estimate of any status → `400 invoice.estimate_exists` on `jobId`;
   4. the Job has an Invoice → `409 invoice.already_exists` (a Conflict with the code and no field list, as `estimate.already_exists`; the developer's decision, 9 Dec 2026, so a double tap of Create invoice and of Create estimate answer alike);
   5. no items → `estimate.items_required`, over 20 → `estimate.too_many_items` (both on `items`, alone); then every bad field of every item at once on `items[i].field`; last, a Taxable item with the Provider's tax rate 0 → `estimate.tax_rate_required`.
3. The Customer of the Job is loaded (through the filter).
4. `Invoice.Create` repeats the checks (the Domain guards them by throwing), works out the money with the shared piece, then takes `provider.TakeNextInvoiceNumber()` (raises `LastInvoiceNumber` and the Provider's `Version`), copies the Customer's name and first phone and the Job's address and the tax name and rate (null with no Taxable item), and attaches itself to the Job.
5. **One save:** the Invoice and its Line items (INSERT), the Provider (UPDATE … WHERE Version) and the Job's version check (UPDATE … SET Version = the same value WHERE Version = the one read; `IJobRepository.GuardVersion`). A failed save stores nothing and uses no number.
6. The Invoice is read back (`IInvoiceReader.GetAsync`) → `201` with `Location` of `GET /api/invoices/{id}`, `Cache-Control: no-store`.

**Lost save** (all tracked entities are cleared first, no repeat):
- the unique index on the Job (a double tap, or two requests) → `409 invoice.already_exists`;
- the Provider's version, the Job's version, or the same number twice → the handler reads the Job again, in the order of the checks: it is gone → `404`; it is now Canceled → `job.locked`; Completed → `job.completed_locked` (both on `jobId`, the case of decision H); it now has an Estimate → `invoice.estimate_exists` (the case of the story: an Estimate made on another device); it has an Invoice → `invoice.already_exists`; otherwise `409 resource.changed_elsewhere`.

**Create Estimate** (`POST /api/jobs/{jobId}/estimates`, existing): the check `job.invoiced` now reads real data (the Job's own `Invoice`, loaded with the Job through the isolation filter). Its save also checks the Job's version (decision H). On a lost save its handler also reads the Job again: it is gone → `404`; Canceled → `job.locked`; Completed → `job.completed_locked`; it now has an Invoice → `job.invoiced`, as it already tells a new Estimate apart (`estimate.already_exists`); otherwise `409`.

**Why the Job's version is checked and not raised:** `Job.Version` is a concurrency token that Cancel, Move to Active, edit and Visit changes raise. A create that only reads the Job can't see a change saved after its status check. Marking `Version` as modified with the same value makes the create's save fail when another device changed the Job first (the `WHERE` matches no row), and the Job screens of other devices stay current because nothing is raised. This guards one side only: a Cancel that saves after the create is stopped by Story 5.4's Cancel, which will carry its status to the Invoice (5.4-T1).

**Why a parallel Estimate and Invoice cannot both win:** both take a number from the same Provider row (`TakeNextEstimateNumber` and `TakeNextInvoiceNumber` both raise `Provider.Version`), so the second save fails on the version and is told apart by the re-read above. The unique indexes still guard two Invoices.

**Read of the Job:** unchanged. `invoice` and `estimate` are already there; the client works out whether to offer the buttons (decision B).

**Delete job** with a direct Pending Invoice: already works (`JobRules.CanBeDeleted` and `JobRepository.Remove` from 5.1-T1); only a test is added.

## 3. Alternatives
### A. Where the shared Line item checks and money live

#### Option A: One shared piece in the Domain (and one validator in the Application), used by both
- **Pros:**
  - It is what the task asks: "one shared piece, not a copy". A tax or limit rule changes in one place.
  - The Estimate and Invoice tests then pass unchanged, which proves the move.
  - The public names that the tests, the OpenAPI transformer and the client already use (`EstimateRules.MaxItems`, `QuantityMax`, `EstimateLineItemInput`, the codes) can stay.
- **Cons:**
  - It touches the working Estimate code (`Create`, `Update`, `Revise`, the three handlers), so it needs a careful review.

#### Option B: `Invoice.Create` calls the Estimate's code, made `internal`
- **Pros:**
  - A very small change.
- **Cons:**
  - An Invoice depends on the Estimate class for rules that belong to neither; the next document would copy the pattern.

#### Option C: Copy the code into `Invoice`
- **Pros:**
  - No risk for the Estimate.
- **Cons:**
  - Two copies of the tax and limit rules that must stay equal; the task forbids it.

### B. Who works out "can add an Estimate or an Invoice": the server or the client

#### Option A: The client (as now); the server only refuses on create
- **Pros:**
  - It is the rule of Design Note 4.5-T1 (decision C): `JobResponse` gets no `canAddEstimate`; the client has `canAddEstimate` in `shared/estimates/estimate-rules.ts`.
  - Rules are checked on both sides in this project: the client hides the button, the server always refuses (the toast of the story is that refusal).
  - `JobResponse` and the existing client code don't change.
- **Cons:**
  - The rule exists twice; the client part (`&& !job.invoice` and the new `canAddInvoice`) must come in 5.2-T2.

#### Option B: New fields `canAddInvoice` and `canAddEstimate` in the Job read (the wording of the task)
- **Pros:**
  - One place for the rule; the client only shows what it is told.
- **Cons:**
  - Reverses decision C of 4.5-T1; the working Estimate form and Job screen would be rewritten to read the fields.
  - The server flags would still not replace the checks on create.

### C. The code of "an Estimate on a Job with an Invoice"

#### Option A: The existing `job.invoiced` on `jobId`
- **Pros:**
  - It already exists, is published in `ErrorCodes`, mapped in `error-messages.ts` ("This job already has an invoice.") and handled by the Estimate form (toast and back to the Job).
- **Cons:**
  - The task and its test list call it `estimate.invoice_exists`.

#### Option B: A new `estimate.invoice_exists`
- **Pros:**
  - Matches the wording of the task.
- **Cons:**
  - A second code for the same rule; the Estimate form, the text and the existing tests change for nothing. A published code is never renamed.

### D. Codes of the item errors on an Invoice

#### Option A: Reuse `estimate.items_required`, `estimate.too_many_items`, `estimate.item_*`, `estimate.tax_rate_required`
- **Pros:**
  - It is what a shared validator gives; the texts are the same for both documents; nothing to map in the client.
- **Cons:**
  - The names say "estimate" on an Invoice request.

#### Option B: New `invoice.*` codes for the same errors
- **Pros:**
  - Names match the document.
- **Cons:**
  - About 8 more codes and texts, and the validator must pick codes by document, which is a copy in disguise.

### E. How the repository reports a lost save

#### Option A: A new `IInvoiceRepository` with its own result (`Saved`, `AlreadyExists`, `ChangedElsewhere`), as `IEstimateRepository`
- **Pros:**
  - The same shape as the Estimate; the handler is easy to compare; the unique index on the Job is told apart from a lost Provider version.
- **Cons:**
  - A second `DuplicateIndexOf` copy next to the two that exist (`EstimateRepository`, `PublicEstimateRepository`); the small helper moves into one shared internal class.

#### Option B: Add the methods to `IEstimateRepository`
- **Pros:**
  - No new port.
- **Cons:**
  - The Estimate port starts to write Invoices; its result and comments say "Estimate".

## 4. Chosen approach and why
1. **Decision A: Option A, one shared piece.**  
   **Reason:** the task requires it, and the Estimate tests passing unchanged prove nothing moved. Public names (`EstimateRules.MaxItems`, `EstimateLineItemInput`, the codes) stay, so the OpenAPI transformer and the client don't change.

2. **Decision B: Option A, the client works it out.**  
   **Reason:** 4.5-T1 decided it, the rule is checked on both sides anyway, and `JobResponse` stays as it is. The lines about `canAddInvoice` and `canAddEstimate` in the Job read leave the task; the client rules (`canAddInvoice`, `&& !job.invoice` in `canAddEstimate`) come in 5.2-T2.

3. **Decision C: Option A, `job.invoiced`.**  
   **Reason:** it is already built end to end. "Add estimate with an Invoice → `estimate.invoice_exists`" in the task becomes `job.invoiced`.

4. **Decision D: Option A, the `estimate.*` item codes.**  
   **Reason:** one validator, one set of texts. Renaming a published code is never done; the names can be revisited when there is a reason.

5. **Decision E: Option A, a new `IInvoiceRepository`.**  
   **Reason:** it mirrors the Estimate repository, so the lost-save cases (a double tap, a lost Provider version, a repeated number) follow a known pattern. The re-read on a lost save (section 2) tells an Estimate that won from a plain conflict, as the story needs.

6. **Decision F: the order of the checks is** `404`, `job.locked`, `job.completed_locked`, `invoice.estimate_exists`, `invoice.already_exists`, then the items and the tax. All refusals are `400 validation.failed` on `jobId` or `items`, except `invoice.already_exists`, which is `409` as `estimate.already_exists` (changed on 9 Dec 2026 at the developer's request, before any client used the code; the Invoice form of 5.2-T2 handles it as a toast and back to the Job).  
   **Reason:** the same as the Estimate (Job state first, then the one-per-Job rules, then the values). A Job with both an Estimate and an Invoice (made by an approval) answers `invoice.estimate_exists`.

7. **Decision G: the open question "Delete job with an Invoice" is closed, nothing is built for it.**  
   **Reason:** FR25 and UX-DR40 (BA decision, 7 Dec 2026) and 5.1-T1 (decision 3) already say a Pending Invoice goes with its Job, and the code does it. A direct Invoice has the same shape; a test is added.

8. **Decision H: both creates (Invoice and Estimate) check the Job's `Version` in their save and do not raise it.**  
   **Reason:** a create read the Job, checked its status and saved without the Job row, so a Job canceled or completed on another device in between still got its document (the gap noted in the review of this task; the Estimate create has had it since 4.1-T1, which saved only the Provider's version). Checking costs one small `UPDATE` of the Job row; raising the version instead would make every open Job screen on another device stale after each document, which 4.1-T1 and decision B avoid. The refused save is told apart by the re-read (section 2), not shown as a plain conflict. Not chosen: leaving it to Story 5.4 alone, which can only guard the other side.

## 5. Risks and impact
1. **The move of the shared code touches the working Estimate:** `Create`, `Update`, `Revise` and their handlers use it. A slip changes money or limits. Mitigation: no behaviour change, the existing Estimate tests (Domain, Application, Api) run unchanged and must pass; the move is its own commit.
2. **The Estimate and Invoice race (the gap noted in `IJobInvoiceReader` and in the deferred work of 4.5-T1):** closed through the Provider's version and the re-read, not through a constraint, so it depends on both creates really raising `Provider.Version`. A test runs the other request after the handler has read the Job and before its save, so the timing is fixed, and expects exactly one winner and one Invoice or one Estimate, never both.
3. **A Job with a direct Invoice and no Estimate** now exists. The client still offers **Add estimate** on it until 5.2-T2 adds `&& !job.invoice`; Save is then refused with `job.invoiced` and the toast. No screen makes a direct Invoice before 5.2-T2, so only a Swagger call reaches it. The deferred-work entry about `canAddEstimate` stays open until 5.2-T2.
4. **The `estimate.*` codes on an Invoice request:** confusing names in logs and Swagger, harmless for the user (the texts are neutral). Recorded in the remarks of the endpoint.
5. **Cancel job and Move to Active leave a direct Invoice Pending** until 5.4-T1 (`CarryStatusToDocuments` does not touch the Invoice yet). A Canceled Job cannot get an Invoice and cannot be deleted, so nothing breaks; the status follows later. A Cancel that saves after a create has read the Job is not stopped by decision H (it guards the other side only); 5.4-T1 closes it when Cancel loads and changes the Invoice.
6. **Isolation:** the Job, the Customer and the reader all read through the isolation filter, `Invoice` is `IProviderOwned` and `ProviderId` is set once by `Create`; the save guard covers it. Another Provider's Job is `404` before the reader is asked. A test checks `404` and `401`.
7. **Failure and retry:** a failed save stores nothing and uses no number; a double tap gives one Invoice and `invoice.already_exists` for the second; nothing is repeated by the server.
8. **The body size:** the same limit as the Estimate create (64 KB), the same 20 items; the money columns already fit the largest total.
9. **Performance:** one extra read of the Customer and one small `AnyAsync` for the reader, and one extra `UPDATE` of the Job row per create (decision H); nothing a list or a phone connection would notice.

9a. **The Job's version check (decision H) touches the working Estimate create.** A slip would refuse a valid Estimate. Mitigation: the existing Estimate tests run unchanged; new tests cover a Job changed between the check and the save (Canceled, Completed, edited) for both creates. A Visit edit or a description edit on another device at the same moment also refuses the create with `409 resource.changed_elsewhere`; the client reads again and nothing is lost. The two creates take the Provider row and the Job row in one save; if SQL Server ever picks one as a deadlock victim (error 1205), `InvoiceRepository` and `EstimateRepository` answer `ChangedElsewhere` like any other lost save (a `409` after the re-read) and not a `500`; nothing was stored.
10. **Contract:** `openapi.json` and the client change (new endpoint, two codes); the build rewrites the file and it is committed.

## 6. Technologies
- .NET SDK – 10.0.403 (`net10.0`), ASP.NET Core Web API – 10.0 (controllers).
- Entity Framework Core + SQL Server provider – 10.0.14; Microsoft.Data.SqlClient – 6.1.8 (the unique index errors 2601 and 2627).
- Microsoft.AspNetCore.OpenApi – 10.0.14 and NSwag – 14 (the regenerated Angular client).
- xUnit – 2.9.3, NSubstitute – 6.2.0, Testcontainers.MsSql – 4.16.0, Microsoft.AspNetCore.Mvc.Testing – 10.0.14.
- Angular 22 / TypeScript 6: only `error-messages.ts` and the generated client.

## 7. Questions for the BA/QA intern
- **Requirements:** the task's "Open (BA)" question (Delete job with an Invoice) looks answered by FR25 and UX-DR40 (7 Dec 2026): a Pending Invoice goes with its Job, and 5.1-T1 already builds it. Can it be closed and the item removed from the task?
- **Acceptance criteria:** a Job that has both an Estimate and an Invoice (an approval made it) and gets a stale Create invoice answers `invoice.estimate_exists` (the Estimate is checked first). Is that text right for it, or should it be "This job already has an invoice."? The buttons are hidden in that state, so only a stale screen sees it.
- **Testing:** the task and the story talk about `estimate.invoice_exists`, `canAddInvoice` and `canAddEstimate` in the Job read. This note replaces them with `job.invoiced` and the client's rules (decisions B and C). The task text needs the same edit.
- **Future considerations:** `epics.md` still points Story 5.2 to Story 5.8 (the form) and Story 5.7 (the tab), while the story on GitHub says 5.7 and 5.6. Which numbers are right?

## 8. Estimate
3 Hours (2 for the Invoice create, 1 for the Job's version check in both creates).
