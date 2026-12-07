# Design Note: 4.1-T1. Estimate create and read endpoints
**Task:** [4.1-T1 Estimate create and read endpoints](https://github.com/Reenbit/camp-2026-mmartsinko/issues/244) (Story 4.1: "Estimate form from a Job")  
**Author:** Andriy Kravchenko  
**Date:** 2026-12-01

## 1. What this touches
The server side of creating an Estimate from a Job: `POST /api/jobs/{jobId}/estimates` saves a Draft Estimate with its Line items, `GET /api/estimates/{id}` reads it, and `GET /api/jobs/{id}` gets an `estimate` summary. **Tests first**: commit (a) has the failing tests and the stubs (`Estimate.Create`, the create handler that throws `NotImplementedException`, controller actions that return 501); commit (b) has the code, the migration, `openapi.json` and the regenerated client. The form (4.1-T2), Line item limits and the picker (4.2), tax and totals (4.3), the link (4.4) and an Estimate without a Job are not built here.

**Base branch:** `main` (3.1 and 3.5) with 3.7 and 3.8 merged in first, at the developer's decision.

- **Domain:** `Estimate`, `EstimateLineItem`, `EstimateStatus` (`Draft`, `Approved`, `NotApproved`, `Canceled`), the field rules, `Provider.LastEstimateNumber` with `TakeNextEstimateNumber()`; `Job.Cancel` and `Job.MoveToActive` also change the Estimate.
- **Application:** `CreateEstimate` and `GetEstimate` use cases, the repository and reader ports; `GetJob` gets `estimate`.
- **Infrastructure:** configuration, repository, reader, one migration.
- **Api:** `EstimatesController`, DTOs, `estimate` in `JobResponse`.
- **Client:** the regenerated API client and two texts in `error-messages.ts`.

## 2. Data flow
1. The client sends `POST /api/jobs/{jobId}/estimates` with the Line items (`name`, `unitPrice`, `type`, `taxable`, `quantity`). No Customer data or number is read from the body.
2. The handler loads the Job through the isolation filter. Checks in this order: `404` (missing or another Provider's Job), `job.locked` (Canceled), `job.completed_locked` (Completed), `409 estimate.already_exists`, `estimate.items_required`, then each item (`quantity > 0`, `unitPrice >= 0`).
3. It copies the Customer's name, the first phone by `Position` (or none) and the Job's address onto a Draft; `CreatedOn` is today in the Provider's time zone.
4. `Provider.TakeNextEstimateNumber()` raises `LastEstimateNumber` and `Provider.Version` by 1 and gives `E-0001`, `E-0002`… (`E-{n:D4}`, no upper limit).
5. The Estimate and the Provider are saved in one `SaveChanges`, so a failed save does not use the number. On a Provider version conflict the handler does not repeat: it reads the Job once more, and if the Job now has an Estimate (a double tap) answers `409 estimate.already_exists`, otherwise `409 resource.changed_elsewhere` and the client reads again, as for every other change. The unique index on `JobId` is mapped to `estimate.already_exists` too, never `500`.
6. The answer is `201` with the saved Estimate and a `Location` header.
7. `Job.Cancel` sets the Job's Estimate to `Canceled` and `Job.MoveToActive` sets a `Canceled` one to `Draft`, in the same save (FR20).
8. `GET /api/estimates/{id}` returns the Estimate, its items by `Position` and the company block read live from the profile (`logoUrl`, name, phones, address). `GET /api/jobs/{id}` adds `estimate: { id, number, status, createdOn, subtotal }` or `null`; `subtotal` is the sum of `unitPrice × quantity`, without tax.

### The contract

**`POST /api/jobs/{jobId}/estimates`**, body:

| Field | Type | Null? | Rule |
| --- | --- | --- | --- |
| `items` | array | no | 1 to 20 (`estimate.items_required`; above 20 is `estimate.too_many_items` on `items`, Design Note 4.2-T1) |
| `items[].name` | string | no | Trimmed, one line, up to 100 characters (as My Items) |
| `items[].unitPrice` | decimal | no | 0 to 999,999.99, at most 2 decimals (the My Items rule); stored as `decimal(18,2)` |
| `items[].type` | `Service`, `Material` | no | A string, as `CatalogItemType` |
| `items[].taxable` | boolean | no | `true` is `TaxStatus.Taxable` |
| `items[].quantity` | integer | no | 1 to 999, whole number; outside is `estimate.item_quantity_out_of_range` (Design Note 4.2-T1) |

There is no Customer data, address, number, date or status in the body. Success is `201` with the Estimate below and `Location: /api/estimates/{id}`.

**Estimate** (the answer of `POST` and `GET /api/estimates/{id}`):

| Field | Type | Null? | Value |
| --- | --- | --- | --- |
| `id`, `jobId` | uuid | no | |
| `number` | string | no | `E-0001` |
| `status` | `Draft`, `Approved`, `NotApproved`, `Canceled` | no | A string like `JobStatus`; a new one is `Draft` |
| `createdOn` | date | no | The Provider's local date, `2026-12-01` |
| `customerName` | string | no | Copied from the Customer |
| `customerPhone` | string | yes | The first phone, 10 digits; null when none |
| `address` | string | yes | The Job's address, copied |
| `jobDescription` | string | no | The Job title, read live (shown in bold under the number) |
| `version` | integer | no | `0` for a new one |
| `items[]` | array | no | By `Position`: `id`, `name`, `unitPrice`, `type`, `taxable`, `quantity` |
| `company` | object | no | Read live from the profile: `logoUrl` (a 15-minute link, null when no logo), `businessName` (null when not set), `phones` (10 digits each), `address` (null when none) |

**Job** (`GET /api/jobs/{id}`) gets `estimate`: `{ id, number, status, createdOn, subtotal }` or `null`. `subtotal` is the sum of `unitPrice × quantity`, without tax.

**Errors** (the same body as the other endpoints):

| Answer | Code | Field | When |
| --- | --- | --- | --- |
| `401` | `auth.unauthorized` | | No valid token |
| `404` | `resource.not_found` | | The Job (or Estimate) is missing or another Provider's |
| `400 validation.failed` | `job.locked` | `jobId` | The Job is Canceled |
| `400 validation.failed` | `job.completed_locked` | `jobId` | The Job is Completed |
| `409` | `estimate.already_exists` | | The Job already has an Estimate |
| `400 validation.failed` | `estimate.items_required` | `items` | No Line items |
| `400 validation.failed` | `estimate.item_name_required` / `_too_long` / `_invalid` | `items[i].name` | Name rules |
| `400 validation.failed` | `estimate.item_price_required` / `_out_of_range` | `items[i].unitPrice` | Price rules |
| `400 validation.failed` | `estimate.item_type_required` | `items[i].type` | No type |
| `400 validation.failed` | `estimate.item_taxable_required` | `items[i].taxable` | No tax flag |
| `400 validation.failed` | `estimate.item_quantity_required` / `_out_of_range` | `items[i].quantity` | Quantity rules |
| `409` | `resource.changed_elsewhere` | | The save lost to another save of the Provider; not repeated |

`error-messages.ts` gets `estimate.items_required` and `estimate.already_exists` in this task; the texts for the `estimate.item_*` codes belong to the form (4.1-T2 and 4.2). The checks run in the order of the table; the item rules report every bad field at once.

## 3. Alternatives

### A. Where the number counter lives
#### Option A: a column on `Provider` that raises `Provider.Version`
- **Pros:**
  - No new table; the same pattern as `Job.AddVisit`; a Domain rule that is easy to test; saved with the Estimate in one transaction.
- **Cons:**
  - A new Estimate can give a `409` to a profile edit open elsewhere; a parallel save gets `409` and the client reads again.

#### Option B: a separate counters table
- **Pros:**
  - Does not touch `Provider.Version`.
- **Cons:**
  - A new table, a row to create on first use, a backfill.

#### Option C: `MAX(number) + 1`
- **Cons:**
  - Reuses a deleted number and can repeat one under parallel saves; the task forbids both.

### B. Job status change and the Estimate
#### Option A: change the Estimate in the same save (here)
- **Pros:**
  - A canceled Job never keeps a Draft Estimate.
- **Cons:**
  - Two existing Domain methods and their tests change.

#### Option B: later task
- **Cons:**
  - A canceled Job with a Draft Estimate exists until then.

### C. Foreign key Estimate → Job
#### Option A: `Restrict`; Story 3.6 deletes a Draft Estimate on purpose (done, 5a items 7 and 13)
- **Pros:**
  - A document is never deleted silently.

#### Option B: `Cascade`
- **Cons:**
  - A seen document disappears with its Job.

### D. Company block
#### Option A: live from the profile
- **Pros:**
  - No copy to keep in step.
- **Cons:**
  - A seen document shows a changed address or phone.

#### Option B: copy on create
- **Cons:**
  - More columns and a stale logo link.

## 4. Chosen approach and why
1. **Counter: Option A.** Simplest and safe on failure. Editing the profile and creating a document at the same moment is very rare for one user, and the profile screen reads the profile again on every open, so the client has no stale version.
2. **Status change: Option A.** The rule is agreed (FR20); fixing it now avoids bad data.
3. **Foreign key: Option A.** Safe by default.
4. **Company block: Option A.** Customer data is copied, company data follows the profile.
5. **Item checks:** `quantity > 0` and `unitPrice >= 0` now (BR-13), the 20-item limit in 4.2.
6. **Other:** `Job.Version` is not raised by an Estimate; unique indexes on `JobId` and `(ProviderId, Number)`; items have no `ProviderId` of their own, like Visits.

## 5. Risks and impact
1. **Base branch:** 3.7 and 3.8 both add `ListJobs` and neither has `main`, so merging may conflict in `JobsController.cs`, `openapi.json` and the client. Merge them first and regenerate instead of merging by hand.
2. **Provider version:** a new Estimate can give one `409` to a profile edit open on another device; the Company profile screen already handles it.
3. **Parallel saves:** there is no repeat, so a second save at the same moment for one Provider ends with `409 resource.changed_elsewhere`; not expected for one user, and a double tap on one Job still gets `estimate.already_exists`. Two creates for different Jobs on two devices at nearly the same moment give the second one the same `409`; the form (4.1-T2) makes the retry a single tap.
4. **Cancel and Move to Active:** a mistake here would leave a wrong Estimate status on a canceled Job; their tests change.
5. **Isolation:** the Estimate is read through the isolation filter; tests check that Provider B gets `404` on A's Job and Estimate.
6. **Incomplete profile:** the company block may have empty values and the Estimate is still created; blocking is for the link (4.4).
7. **CI:** commit (a) fails the checks on purpose; the pull request is not merged before commit (b).
8. **Accepted risk, Estimate and Job status:** making an Estimate does not raise `Job.Version`, so a Cancel and a create that run at the same moment on two devices can both succeed: the Job ends Canceled with a Draft Estimate that was not canceled. It needs two devices within milliseconds for one user, so it is accepted and not fixed. The way to close it later is to raise `Job.Version` when an Estimate is attached (a stale Cancel then gets `409`); the cost is that adding or deleting a Visit at the same moment also gets a `409`. Locking in a transaction alone does not close it, because the two requests read the Job separately.

## 5a. Changes during implementation
What the code does that the sections above did not say, or say differently. The first group matters for the form (4.1-T2) and the Job screen.

### For the frontend
1. **The `estimate.item_*` codes are not published.** The nine codes are returned in `errors[].code` on `items[i].field`, but they are not in `ErrorCodes`, the OpenAPI document or the generated `ApiProblemDetailsCode`, because that enum needs a text for each code (`ERROR_MESSAGES` is a `Record`) and the texts belong to the form. The form task (4.1-T2) must add the nine codes to `ErrorCodes` and their texts, then regenerate the client. Until then the client sees them only as plain strings. Only `estimate.items_required` and `estimate.already_exists` are typed and have texts ("Add at least one item.", "This job already has an estimate.").
2. **`estimate.already_exists` is a `409` with no field.** On it the form should read the Job again and open the Estimate it now shows in `estimate`, not show an error. `job.locked` and `job.completed_locked` come on the field `jobId`; they are form-level errors, not field errors.
3. **The request fields are all nullable in the generated client** (`name`, `unitPrice`, `type`, `taxable`, `quantity` and `items` are `T | undefined`), on purpose: a missing value is a field error, not a failed request. A `type` that is not `Service` or `Material`, or a number where a string is expected, makes the whole body unreadable: `400 validation.failed` with no field errors. A `null` item gives all five field errors for its index.
4. **`JobResponse.estimate`** is `EstimateSummaryResponse | undefined` (`id`, `number`, `status`, `createdOn`, `subtotal`). Every answer that returns a Job carries it: read, create, Cancel and Move to Active. After Cancel its `status` is `Canceled`; after Move to Active it is `Draft` again. Five existing client specs got `estimate: undefined` in their `JobResponse` fixtures.
5. **Formats:** `unitPrice` and `subtotal` are JSON numbers (the client formats them as USD); phones are 10 digits for the Customer and for each company phone; `createdOn` is a plain date; `logoUrl` is a 15-minute link, so the client does not store it. Every answer has `Cache-Control: no-store`; `POST` answers `201` with `Location: /api/estimates/{id}`.
6. **`Estimate.version`** is 0 for a new Estimate and rises by 1 each time its Job is canceled or moved back to Active. There is no endpoint that takes it yet.
7. **`JobResponse` also carries the delete facts of Story 3.6** after `version`: `canBeDeleted`, `hasDraftDocuments` (`true` for a Draft Estimate) and `hasExpenses`; `estimate` comes last. A Job with a Draft Estimate can be deleted and the dialog names the Draft; one with an Approved or Not approved Estimate has `canBeDeleted: false`.

### For the server
7. **No repeat of a lost save.** The note first said the handler repeats up to 3 times. It does not: it checks once whether the Job has an Estimate now (`estimate.already_exists`) and otherwise answers `409 resource.changed_elsewhere`. Only the `Provider.Version` conflict and the number index lead there. The contract did not change; the frontend should treat `resource.changed_elsewhere` on create as it does everywhere else (read the Job again, then offer a retry that is a single tap).
8. **`Estimate.Version` rises on status changes.** The note said only "0 for a new one"; `Job.Cancel` and `Job.MoveToActive` raise it by 1 (an Estimate that is already Canceled is left as it is). Any status, Approved included, goes to Canceled and back to Draft, as the Epic 4 rule says (the earlier approval is voided).
9. **`JobRepository.FindAsync` always loads the Estimate** with its items, so Visit changes read it too (one extra join). Cancel and Move to Active need it; a separate method can come if this shows up in a measurement.
10. **A duplicate number** (the unique index on the Provider and the number) is mapped like a lost Provider version: `409 resource.changed_elsewhere`, after the same check for an existing Estimate.
11. **Quantity upper limit** stays open, with the item limit, for Story 4.2 (in the deferred work).
12. **Tests are one block with the code.** The two-commit plan (a) failing tests and stubs, (b) code was not followed: tests and code were written together. A test now pins the cost of decision A: a Tax settings save made from the Provider version read before an Estimate was made gets `409`, and one made from the version read again is saved.
13. **Delete a Job with a Draft Estimate (merged with Story 3.6, 2026-12-01).** The foreign key stays `Restrict`, so the delete removes the Draft Estimate on purpose: `JobRepository.Remove` removes the loaded Estimate with its Line items in the same save as the Job, after `Job.GuardDelete`. `JobRules.CanBeDeleted(status, estimateStatus)` lets an Active Job be deleted when it has no Estimate or a Draft one; an Approved, Not approved or Canceled Estimate keeps the Job (`400 job.cannot_be_deleted`). The Provider's last number is not lowered, so the number is not used again. Whether an Approved Estimate should block the delete is a question for the BA/QA intern.

## 6. Technologies
- .NET SDK – 10.0.403, ASP.NET Core Web API 10.0.
- EF Core and SQL Server provider – 10.0.14; `dotnet-ef` 10.0.14.
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** Should the Job title shown on the Estimate be fixed at creation too? It can be edited in 3.6, and a seen document would change. Proposed: live.
- **Requirements:** For a Customer with several phones, is the first one right?
- **Acceptance criteria:** Can an Estimate be created for a Job of an archived Customer? Proposed: yes.
- **Testing:** Is there an upper limit for the quantity? Name and price reuse the My Items limits (100 characters, $999,999.99); the quantity has no upper limit yet and the item count limit comes in 4.2.
- **Future considerations:** Deleting a Draft whose link was generated (OQ-50) and editing an Approved Estimate (OQ-45) are not built here.

## 8. Estimate
3 Hours.

- tests and stubs – 1 h;
- Domain, handlers, repositories, controller, migration – 1.5 h;
- `openapi.json`, client, error texts – 0.5 h.
