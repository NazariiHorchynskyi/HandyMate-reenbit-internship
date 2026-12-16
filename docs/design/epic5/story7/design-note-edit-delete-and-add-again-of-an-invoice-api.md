# Design Note: 5.7/5.8-T1. Edit and delete a Pending Invoice, add it again (server)
**Task:** [5.7/5.8-T1 Edit and delete a Pending Invoice, add it again (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/529) (Story 5.7: "Edit a Pending Invoice, choose and add items", #439; Story 5.8: "Delete a Pending Invoice and add it again", #440)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-10

## 1. What this touches
Three new Invoice endpoints of the signed-in Provider: **Edit** (`PUT /api/invoices/{id}`), **Delete** (`DELETE /api/invoices/{id}?version=N`) and **Add again** (`POST /api/jobs/{jobId}/invoices/from-estimate`, no body), with one new error code, `invoice.estimate_not_approved`. Edit reuses the shared Line item piece of 5.2-T1 (`LineItemValidator`, `PricedLineItems.Prepare`); Add again reuses `Invoice.CreateFromEstimate` of 5.1-T1. The Estimate's lock (`estimate.invoiced`) is already read live, so it lets go by itself once the Invoice is deleted. Server, plus the two texts in the client's `error-messages.ts`. Tests first.

**Base branch:** `task/invoice-follows-job-#482` (contains `main`, 5.3-T1, 5.3-T2 and 5.4-T1: the Paid lock and `hasInvoice`).

**Decided before this note (the card's Open BA):**
1. **Tax on Edit** (Open 1): the tax name and rate come from the Provider's current Settings, as on an Estimate's Edit (4.4-T1). The planning says Line items, tax and totals work "exactly as on Estimates".
2. **The Customer's page during an Edit or a Delete** (Open 2): not in this task. The Customer's page is 5.9 and the payment Epic 8; Story 5.8 already says a deleted Invoice's link shows "This link has expired.".
3. **Add again** (Open 3): a separate `POST /api/jobs/{jobId}/invoices/from-estimate` with no body. A technical decision, not a BA question.
4. **Delete job with a Pending Invoice** (Open 4): already built in 5.1-T1, decision 3: the Job is deleted with its Pending Invoice.

**The map of the card to the code** (✔ done, ◐ partly, ✘ missing):

| Point | State | Where |
| --- | --- | --- |
| Shared Line item validator and money | ✔ | `LineItemValidator.ValidateItems` and `ValidateTaxRate` (Application), `PricedLineItems.Prepare` (Domain); used by the Estimate's create, edit, revise and the direct Invoice create |
| `Invoice.Update` | ✘ | none; `Estimate.Update` is the model (Prepare, new Line item ids, `Version` + 1) |
| `PUT /api/invoices/{id}` | ✘ | none |
| `invoice.not_pending` and `Invoice.GuardPending` | ✔ | 5.3-T1, used by Generate link; text "Only a pending invoice can get a link." |
| `DELETE /api/invoices/{id}` | ✘ | none; `IInvoiceRepository` has no `Remove` |
| The number counter never goes back | ✔ | `Provider.TakeNextInvoiceNumber` (`LastInvoiceNumber`); a delete never touches it |
| The Job's `invoice: null` after a delete | ✔ | the Job read takes the Invoice summary live (`JobRepository`) |
| `Invoice.CreateFromEstimate` | ◐ | copies the Estimate's items, tax and totals and takes the next number; but `CreatedOn` is the Estimate's `ApprovedOn`, not today |
| `POST /api/jobs/{jobId}/invoices/from-estimate` | ✘ | none |
| `invoice.estimate_not_approved` | ✘ | none |
| Two parallel creates give one Invoice | ✔ | the unique index `IX_Invoices_JobId` → `InvoiceSaveResult.AlreadyExists`; the lost save re-reads the Job (`CreateInvoiceCommandHandler`) |
| `canAddInvoice` | ◐ | only on the client (`shared/invoices/invoice-rules.ts`): Active, no Estimate, no Invoice; the server's `JobResponse` has no such field |
| `estimate.invoiced` lets go after the delete | ✔ | `Estimate.GuardNotInvoiced(JobHasInvoiceAsync)` is a live check in the edit, delete and revise handlers; `hasInvoice` on `EstimateResponse` is read live too |
| An Approved Estimate stays locked | ✔ | `GuardDraft` (`estimate.not_draft`) and `GuardRevisable` (`estimate.not_revisable`) run before the Invoice check |

## 2. Data flow
1. **Edit** (`PUT /api/invoices/{id}`, body `{ items, version }`): the handler finds the Invoice with its Line items through the isolation filter (missing or another Provider's → `404 resource.not_found`); `version` differs → `409 resource.changed_elsewhere`; not Pending → `400 invoice.not_pending` on `id`; then the item checks of the create (`estimate.items_required`, `estimate.too_many_items`, the `items[i].*` codes), then `estimate.tax_rate_required` on `items`. `Invoice.Update(provider, now, items)` runs `PricedLineItems.Prepare` with the current Settings, replaces the Line items (new ids, the order sent), sets the tax copy, Subtotal, Tax and Total, and raises `Version` by 1. The number, `CreatedOn`, the Customer's name and phone, the address, the Job, the status and the link fields stay. One save (the Invoice's `Version` is a concurrency token, so a Cancel job in between makes it `409`); the answer is `200` with the Invoice read back.
2. **Delete** (`DELETE /api/invoices/{id}?version=N`): not found → `404`; `version` differs → `409`; not Pending → `400 invoice.not_pending` on `id`. The Invoice is removed with its Line items (owned rows) in one save. The Provider's `LastInvoiceNumber` is not touched, so the next Invoice is `I-0002`. A save that lost a race answers `204` when the Invoice is gone by then, else `409` (as the Estimate's delete). The answer is `204`; then `GET /api/invoices/{id}` is `404`, the Job reads `invoice: null`, and the Estimate (if Pending or Rejected) loses its `estimate.invoiced` lock and `hasInvoice`.
3. **Add again** (`POST /api/jobs/{jobId}/invoices/from-estimate`, no body): the handler finds the Job with its Estimate and Invoice (missing or another Provider's → `404`); checks, on `jobId`, in this order: Canceled → `job.locked`, Completed → `job.completed_locked`, has an Invoice → `409 invoice.already_exists` (as the direct create), no Estimate or the Estimate not Approved → `invoice.estimate_not_approved`. `Invoice.CreateFromEstimate(provider, job, estimate, now)` copies the Estimate's items, tax and totals (not the current Settings), takes the next number and sets `CreatedOn` to today. The save also checks the Job's `version` (as the direct create, `GuardVersion`). A lost save re-reads the Job and runs the same checks, so the second of two parallel calls gets `409 invoice.already_exists` and uses no number. The answer is `201` with the Invoice read back and `Location`. The Estimate stays Approved.

## 3. Alternatives

### The created day of an Invoice made again

#### Option A: `CreateFromEstimate` takes the day from the time it is given, in the Provider's time zone
- **Pros:**
  - One method, no new parameter. On approval the time given is the approval time, so the day is the same as `ApprovedOn` (the existing tests stay green).
- **Cons:**
  - The comment that ties the day to `ApprovedOn` changes.

#### Option B: A new parameter `createdOn`
- **Pros:**
  - Explicit at each call.
- **Cons:**
  - Each caller works out the day itself; two ways to get it wrong.

### The status of "the Job already has an Invoice" on Add again
The card lists `invoice.already_exists` with the `400` codes.

#### Option A: `409 invoice.already_exists`, as the direct create (5.2-T1)
- **Pros:**
  - One code, one status; the client already handles it.
- **Cons:**
  - Not the card's literal wording.

#### Option B: `400` with the code on `jobId`
- **Pros:**
  - The card's wording.
- **Cons:**
  - The same code with two statuses.

### The text of `invoice.not_pending`
The code exists with "Only a pending invoice can get a link." (Generate link, 5.3-T1); the card asks for "This invoice can't be changed any more." for Edit and Delete.

#### Option A: One text for the code: "This invoice can't be changed any more."
- **Pros:**
  - One code, one text (the rule of `error-messages.ts`); it reads right for Generate link too, and the screen reloads on it anyway.
- **Cons:**
  - Changes the agreed text of 5.3-T1.

#### Option B: A second code for Edit and Delete
- **Pros:**
  - The Generate link text stays.
- **Cons:**
  - Two codes for one rule (`GuardPending`).

### Where `canAddInvoice` changes
The card says "The Job read: canAddInvoice is also true for an Active Job with an Approved Estimate and no Invoice", but the rule lives only on the client.

#### Option A: Leave it to 5.7/5.8-T2
- **Pros:**
  - The Add invoice button of the Job screen is T2's; with the rule changed now, Add invoice would open the direct form, which the server refuses with `invoice.estimate_exists`.
- **Cons:**
  - The card's sentence is not done here.

#### Option B: A server field `canAddInvoice` on `JobResponse` now
- **Pros:**
  - One rule on the server.
- **Cons:**
  - A contract change the client does not use yet; the client rule exists already.

## 4. Chosen approach and why
1. **Created day: Option A.**  
   **Reason:** one method; the approval keeps its day, Add again gets today.
2. **Add again on a Job with an Invoice: Option A, `409 invoice.already_exists`** (decided by Roman, 10 Dec 2026). A deliberate deviation from the card, which lists the code with the `400` answers.  
   **Reason:** the same code and status as the direct create, so the client handles both the same way.
3. **`invoice.not_pending` text: Option A** (decided by Roman, 10 Dec 2026).  
   **Reason:** one code, one text.
4. **`canAddInvoice`: Option A, in T2** (decided by Roman, 10 Dec 2026).  
   **Reason:** the rule and the button that uses it change together.
5. **`invoice.estimate_not_approved`:** a new code on `jobId`; text "This job's estimate isn't approved yet." (to confirm with the BA). The client reloads on it (T2).
6. **Commits:**
   - (A) this note;
   - (B) the stubs and the failing tests: `Invoice.Update` that does nothing, `InvoiceErrorCodes.EstimateNotApproved` with its `ErrorCodes` entry, `openapi.json` and the regenerated client, and a stub text for the new code in `error-messages.ts`, so every test compiles and fails on its assertion; the branch `task/invoice-edit-delete-tests-#529` is made on this commit;
   - (C) Edit; (D) Delete; (E) Add again; (F) the texts, the comments and the rules lines.
7. **The tests:**
   - **Domain** (`InvoiceTests.Update.cs`, new): Update on a Pending Invoice replaces the items, works out Subtotal, Tax and Total, raises `Version`; the number, `CreatedOn`, the Customer's name and phone, the address and the link fields stay; Rejected, Paid or Canceled → `InvoiceRuleException` `NotPending` with nothing changed; the tax is the Provider's current one (8.25% saved, Settings 9% → 9%); a refused item list changes nothing. `CreateFromEstimate` some days after the approval → `CreatedOn` is that day.
   - **Api** (`JobsControllerTests.InvoiceEditDelete.cs`, new):
     - PUT: `200` with the new items and totals and `version` 1, the same number, day and link; each item code and `estimate.tax_rate_required`; a stale version → `409`; Rejected, Paid or Canceled (status by SQL or a real Cancel job) → `invoice.not_pending`; Settings 8.25% → 9% then Edit → 9%; a Paid Invoice keeps 8.25%.
     - DELETE: `204`, then `GET` → `404`, the Job's `invoice` null, the Line items gone, the next Invoice is `I-0002`; a stale version → `409`; not Pending → `invoice.not_pending`; again → `404`.
     - Add again: an Approved Estimate and no Invoice → `201` Pending, the Estimate's items, tax and totals, `I-0002`, today, the Estimate still Approved; Settings changed meanwhile → the Estimate's tax kept; a Pending or Rejected Estimate, no Estimate, an existing Invoice, a Canceled or a Completed Job → the codes above, nothing saved and no number used; two parallel calls → one `201` and one `409`, one Invoice.
     - The Estimate after a delete: a Pending one can be edited and deleted, a Rejected one revised; an Approved one stays `estimate.not_draft`.
     - Isolation: Provider B gets `404` on Provider A's Invoice (PUT, DELETE) and Job (Add again); no token → `401`.
   - **Client** (`error-messages.spec.ts`): the texts of `invoice.not_pending` and `invoice.estimate_not_approved`.

## 5. Risks and impact
1. **The Customer's link of an edited or deleted Invoice:** an edit keeps the token, so the link shows the new version (5.9 reads the Invoice live); a delete removes the row, so the token is unknown and 5.9's page answers "expired". Nothing to store here.
2. **A delete against a Cancel job at the same moment:** both change the Invoice row; the Invoice's `Version` is a concurrency token, so the loser gets `409` (or, for the delete, `204` when the row is gone).
3. **Add again against an approval or a direct create:** the unique index on `JobId` keeps one Invoice; the lost save re-reads the Job and uses no number.
4. **Changed text of `invoice.not_pending`:** the Invoice screen (5.3-T2) reads it after a refused Generate link; its spec and `error-messages.spec.ts` change on purpose.
5. **Contract change:** two new endpoints, one new request body (`UpdateInvoiceRequest`), one new code; the client is regenerated in the same PR. No migration.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core Web API, EF Core 10, SQL Server 2022 (Testcontainers).
- xUnit, Microsoft.AspNetCore.Mvc.Testing.
- NSwag 14 (the client is regenerated).
- Angular 22, TypeScript 6, Vitest (the texts only).

## 7. Questions for the BA/QA intern
- **Requirements:** the text of `invoice.estimate_not_approved`: "This job's estimate isn't approved yet."? The client reloads the Job on it, so it is a fallback.
- **Acceptance criteria:** `invoice.not_pending` gets one text everywhere: "This invoice can't be changed any more.", also after a refused Generate link (it was "Only a pending invoice can get a link."). Is that right?

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 2 h.**

- Compared with 4.4-T1 (the Estimate's Edit and Delete, the same shape) and 5.4-T1 (estimated 1 h 15 min); this task has three endpoints (Edit, Delete, Add again), so about 1.5 times 5.4-T1.
- stubs and failing tests – 0.7 h;
- Edit, Delete and Add again (Domain, handlers, controller) – 0.6 h;
- regenerate, checks, both reviews, the note – 0.7 h.

**PR size** (the limit is 1,000 lines a PR): note ~190; commit (B) about 700 (tests ~600, stubs and generated ~100); commits (C) to (F) about 400. **About 1,300**: two PRs (A+B, then C to F).
