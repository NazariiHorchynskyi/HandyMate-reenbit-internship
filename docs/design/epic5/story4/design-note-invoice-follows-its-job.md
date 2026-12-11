# Design Note: 5.4-T1. The Invoice follows its Job: cancel, back to Active, Paid locked
**Task:** [5.4-T1 Invoice follows its Job: cancel, back to Active, Paid locked](https://github.com/Reenbit/camp-2026-mmartsinko/issues/482) (Story 5.4: "Paid Invoice locked; Invoice canceled with its Job and back to Active", #257)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-10

## 1. What this touches
The Job's status cascade (`Job.CarryStatusToDocuments`, 4.12-T1) gets the Invoice: Cancel job cancels a Pending Invoice and stops its link, Move to Active brings it back to Pending with the link stopped until Generate link, Complete leaves it. A Paid Invoice is already locked by what exists today, so this task pins it with tests. The Estimate screen learns whether the Job has an Invoice (`hasInvoice` on `EstimateResponse`) and then hides Edit and Revise and shows a grey line. Server and client, tests first.

**Base branch:** `task/invoice-screen-#481` (contains `main` with 5.3-T1, and 5.3-T2).

**Decided before this note (they win over the card's words):**
1. **The link of a canceled Invoice:** `LinkExpiresAt` is cleared on Cancel job (review of #511) **and** on Move to Active (the card), as the Estimate does (`Estimate.Cancel`, `Estimate.Reactivate`). The token and the number stay. The #511 test `GenerateLink_on_a_Canceled_Invoice_whose_link_still_works…` is rewritten to cancel through a real Cancel job and to check that `link` and `linkExpiresAt` are null; its comment's story reference is fixed (it names Story 5.5).
2. **The Estimate screen criterion of Story 5.4** (not in the card) is built here, in a commit of its own, through a new `hasInvoice` field on `EstimateResponse`.
3. **The criterion "approved again → no new Invoice, rejected → the Invoice stays Pending"** (not in the card) already works; an Api test for the whole flow goes into the tests commit.
4. **A Paid Invoice in tests** is set by SQL as a Completed Job with a Paid Invoice, the only real state until Epic 8.
5. **Delete job with an Invoice** (the card's Open BA) is not touched: 5.1-T1, decision 3, already deletes a Pending Invoice with its Job and refuses a Job with any other Invoice (`JobRules.CanBeDeleted`).

**The map of the card and the story to the code** (✔ done, ◐ partly, ✘ missing):

| Point | State | Where | Covered by |
| --- | --- | --- | --- |
| Cancel job cancels the Invoice unless Paid, in the same save | ✘ | `Job.CarryStatusToDocuments` changes only the Estimate; `JobRepository.FindAsync` already loads the Invoice, one save | none |
| A failure on the Invoice leaves the Job Active | ◐ | one `SaveChanges`; the Invoice's `Version` and `LinkToken` are concurrency tokens | none for the Invoice |
| Move to Active: Canceled → Pending, `LinkExpiresAt` null, token and number kept | ✘ | none | none |
| Generate link after Move to Active gives the same link for 7 days | ✔ code, ✘ test | `Invoice.GenerateLink` keeps the token when the link doesn't work; `InvoiceReader` gives `link: null` with no time | Domain `InvoiceTests.Link` (expired token only) |
| Each cascade raises the Invoice's version | ✘ | none | none |
| Paid: Generate link refused with `invoice.not_pending` | ✔ | `Invoice.GuardPending` | Api `JobsControllerTests.InvoiceLink.GenerateLink_on_an_Invoice_that_is_not_Pending…` (status by SQL) |
| Paid: the Job is Completed and can't be canceled or deleted | ✔ code, ✘ test with an Invoice | `Job.Cancel` (`job.completed_locked`), `Job.GuardDelete` | Job tests without an Invoice |
| Paid: Edit, Delete and Cancel of the Invoice itself | n/a | no such endpoints yet (Edit 5.7, Delete 5.8; no Void by the story) | — |
| Approved again after Move to Active → no second Invoice | ✔ code, ◐ tests | `AnswerEstimateCommandHandler` (`source.Job.Invoice is null`) | Application `Approve_of_a_Job_that_already_has_an_Invoice…`; no Api test of the whole flow |
| Rejected after Move to Active → the Invoice stays Pending | ✔ code, ✘ test | a Reject never loads the Invoice | none |
| Estimate with an Invoice refuses Edit, Delete and Revise | ✔ | `Estimate.GuardNotInvoiced` (`estimate.invoiced`) | Api `JobsControllerTests.EstimateInvoiced` (two tests) |
| Estimate screen: no Edit or Revise, the grey line | ✘ | `EstimatePage` shows Edit for any Draft and Revise for any Not approved; `EstimateResponse` has no Invoice flag | none |
| Client: Invoice screen of a Paid or Canceled Invoice has no buttons; chip Paid (success), Canceled (danger) | ✔ | `InvoicePage` (`pending` only) | `invoice-page.spec.ts` (no Edit), `invoice-page-link.spec.ts` ("%s shows its chip, no footer button and no Paid in cash"), `invoice-part.spec.ts` (chips) |
| Client: the Job's Invoice row after Cancel job and Move to Active | ✔ code, ✘ test | `JobPage.sendAction` sets the Job from the action's answer, which has the `invoice` summary | none |
| Client: the cancel dialog text | ✔ | `job-page.html` | `job-page-status.spec.ts` (`CONFIRM_TEXT`) |

## 2. Data flow
1. **Cancel job** (`POST /api/jobs/{id}/cancel`): the handler finds the Job with its Estimate and Invoice (tracked); `Job.Cancel(today)` sets the Job Canceled and calls `CarryStatusToDocuments`, which calls `Estimate?.Cancel()` and now `Invoice?.Cancel()`: a Pending (or Rejected) Invoice becomes Canceled, `LinkExpiresAt` null, token and number kept, `Version` + 1; a Paid Invoice is left as it is (its Job is Completed, so this branch is a guard). One save: a lost race on the Job, the Estimate or the Invoice changes none of them. The answer is the Job read back with the `invoice` summary (Canceled), so the Job screen's row changes with no extra read. `GET /api/invoices/{id}` gives `link: null`, `linkExpiresAt: null`.
2. **Move to Active**: `Job.MoveToActive()` → `Estimate?.Reactivate()` (Draft, the answer cleared) and `Invoice?.Reactivate()`: only a Canceled Invoice becomes Pending, `LinkExpiresAt` null, `Version` + 1. **Generate link** gives the same token for 7 days; the number never changes.
3. **The Customer answers the Estimate again**: an approval saves the answer and, since the Job has an Invoice, adds none; a rejection never touches the Invoice. The Invoice stays Pending either way.
4. **Complete** (Epic 8): the cascade leaves the Invoice.
5. **The Estimate screen**: `GET /api/estimates/{id}` (and the Generate link answer, which uses the same read) gets `hasInvoice`, read in the same query through the Job's isolation filter. With `hasInvoice` and a Draft ("Pending") or Not approved ("Rejected") Estimate the screen shows no Edit in the header and no Revise in the footer, and shows under the header, in grey, "To change this estimate, delete the invoice first."; Generate link and Copy link stay. When the Invoice is deleted (Story 5.8) `hasInvoice` is false and Edit or Revise come back with no extra code.

## 3. Alternatives

### Where the Invoice's side of the cascade lives

#### Option A: Two Invoice methods, `Cancel()` and `Reactivate()`, called from `CarryStatusToDocuments`
The Estimate's twins: each checks its own status, changes the link and raises `Version`.
- **Pros:**
  - The same shape as the Estimate; the Invoice owns its rules (Paid is never canceled, only a Canceled one comes back); the cascade stays one `switch`.
- **Cons:**
  - Two public methods that only the Job should call.

#### Option B: `Job` sets the Invoice's status directly
- **Pros:**
  - Less code.
- **Cons:**
  - The Invoice's setters would have to open to the Job; the Paid rule would live outside the Invoice.

### How the Estimate screen knows about the Invoice

#### Option A: `hasInvoice` on `EstimateResponse`
- **Pros:**
  - One read; the same check the server uses (`estimate.invoiced`); the Generate link answer carries it too.
- **Cons:**
  - A contract change: `openapi.json` and the generated client.

#### Option B: The screen reads the Job
- **Pros:**
  - No contract change.
- **Cons:**
  - A second request on every open; the screen can be opened from the Estimates list without the Job loaded.

### What Cancel does to a Rejected Invoice
`Rejected` exists in the enum (Story 5.11) but nothing sets it yet.

#### Option A: Pending and Rejected become Canceled; Paid stays
- **Pros:**
  - The story's words: "an Invoice that isn't Paid … becomes Canceled".
- **Cons:**
  - Move to Active then gives a Pending Invoice, not Rejected (the same as the Estimate's answer being cleared).

#### Option B: Only Pending becomes Canceled
- **Pros:**
  - Smaller.
- **Cons:**
  - Against the story's words.

## 4. Chosen approach and why
1. **Cascade: Option A, `Invoice.Cancel()` and `Invoice.Reactivate()`.**  
   **Reason:** it matches `Estimate.Cancel` and `Estimate.Reactivate`, keeps the Paid rule inside the Invoice and keeps one `switch` in `Job`.
2. **Estimate screen: Option A, `hasInvoice`** (decided before this note).  
   **Reason:** one read and the same rule as the server.
3. **Rejected Invoice: Option A.**  
   **Reason:** the story's words; Move to Active resets the answer as it does for the Estimate.
4. **Commits:**
   - (A) this note;
   - (B) the stubs and the failing tests: `Invoice.Cancel()` and `Reactivate()` that do nothing, `HasInvoice` on `EstimateDetails` and `EstimateResponse` always false, `openapi.json` and the regenerated client, so every test compiles and fails on its assertion; the branch `task/invoice-follows-job-tests-#482` is made on this commit;
   - (C) the cascade (Domain, comments, rules lines);
   - (D) the Estimate screen: `hasInvoice` read for real, the client screen.
5. **The tests:**
   - **Domain** (`JobInvoiceStatusTests`, new): Cancel of a Job with a Pending Invoice → Canceled, `LinkExpiresAt` null, token and number kept, `Version` 1; Move to Active → Pending, `LinkExpiresAt` null, token kept, `Version` 2; Complete leaves the Invoice; a refused Cancel or Move to Active leaves it; `Invoice.Reactivate` leaves a Pending Invoice.
   - **Infrastructure** (`InvoiceRepositoryTests`): Cancel and Move to Active change the Invoice in the Job's save; an Invoice Generate link saved between the load and the save of a Cancel job makes the cancel lose, and the Job stays Active.
   - **Api** (`JobsControllerTests.InvoiceFollowsJob.cs`, new):
     - Cancel job with a Pending Invoice, made directly and from an Approved Estimate (`[Theory]`): the Job's `invoice.status` is Canceled; `GET` the Invoice: Canceled, `version` 1, `link` and `linkExpiresAt` null; the Estimate (when there is one) is Canceled.
     - Move to Active: Pending, `version` 2, the same token in the database, `link` null, the same number; the Estimate is Draft ("Pending"); Generate link gives a link with the old token that works 7 days.
     - Paid (Completed Job, Paid Invoice by SQL): Cancel job → `job.completed_locked`, Delete job → refused, Generate link → `invoice.not_pending`; the Job and the Invoice read the same before and after.
     - After Cancel and Move to Active, the Customer approves or rejects the Estimate again (`[Theory]`): still one Invoice with the same id and number, Pending.
     - `hasInvoice` on `GET /api/estimates/{id}`: true with an Invoice, false without.
   - **Api, rewritten** (`JobsControllerTests.InvoiceLink`): the #511 test, as in decision 1.
   - **Client:**
     - `job-page-status.spec.ts`: the Invoice row shows Canceled after Cancel job and Pending after Move to Active, with no read beyond the first;
     - `estimate-page.spec.ts`: with `hasInvoice`, a Pending Estimate has no Edit and a Rejected one no Revise, both show the grey line; with no Invoice, Edit and Revise are there and the line is not; an Approved or Canceled Estimate with an Invoice has no line.

## 5. Risks and impact
1. **The order of the cascade:** the documents change after the Job's own fields and never on a refused change. Covered by the Domain tests of a refused Cancel and Move to Active.
2. **A Paid Invoice on an Active Job** can't exist until Epic 8 and has no test; the cascade leaves it alone by `Invoice.Cancel`'s own rule, so Epic 8 must still complete the Job when it marks the Invoice Paid.
3. **The Customer's page** of a canceled Invoice (5.9) will see an expired link, as for the Estimate; its texts are 5.9's.
4. **Contract change:** a new required `hasInvoice` field on `EstimateResponse`. The client is regenerated in the same PR; client fixtures of `EstimateResponse` get `hasInvoice: false`.
5. **Existing tests:** the #511 test changes on purpose (decision 1); the comment in `CarryStatusToDocuments` and the `InvoiceStatus.Canceled` doc are updated. No migration.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core Web API, EF Core 10, SQL Server 2022 (Testcontainers).
- xUnit, Microsoft.AspNetCore.Mvc.Testing.
- NSwag 14 (the client is regenerated).
- Angular 22, TypeScript 6, Vitest.

## 7. Questions for the BA/QA intern
- **Requirements:** the card's Open BA (Delete job with an Invoice) was already decided and built in 5.1-T1, decision 3: a Job with a Pending Invoice is deleted with it, any other Invoice keeps the Job. Can the card's open question be closed with that answer?
- **Acceptance criteria:** the grey line shows for a Pending or Rejected Estimate only, as the story says; an Approved or Canceled Estimate with an Invoice shows nothing. Is that right?

## 8. Estimate
Suggestion only, for Roman's own estimate: **about 1 h 15 min.**

- Compared with 4.12-T1 (estimated 1 h, **actual 45 min**: the same cascade for the Estimate, mostly tests) and 5.3-T1 (estimated 1 h 15 min, **actual 35 min**: an endpoint, a migration). This task has the cascade with new behaviour (not only tests), one contract field and a small client change, so about 1.5 times 4.12-T1.
- stubs and failing tests – 0.5 h;
- Domain cascade, the read field, the Estimate screen – 0.3 h;
- regenerate, checks, both reviews, the note – 0.45 h.

**PR size** (the limit is 1,000 lines a PR): note ~170; commit (B) about 650 (tests ~550: Domain ~80, Infrastructure ~60, Api ~300, client ~110; stubs and generated ~100); commits (C) and (D) about 150 by hand (Domain ~40, read ~15, client ~50, docs ~45) plus the spec. **About 1,000 together**: one PR if it stays under the limit, else two (A+B, then C+D).
