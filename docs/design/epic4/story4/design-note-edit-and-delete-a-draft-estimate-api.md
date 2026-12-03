# Design Note: 4.4-T1. Edit and delete a Draft Estimate API
**Task:** [4.4-T1 Edit and delete a Draft Estimate API](https://github.com/Reenbit/camp-2026-mmartsinko/issues/383) (Story 4.4: "Edit and delete a Pending Estimate")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-03

## 1. What this touches
Two new endpoints on the Estimate: `PUT /api/estimates/{id}` replaces the Line items of a Draft and recalculates the totals with the current Settings, and `DELETE /api/estimates/{id}?version=N` removes a Draft with its Line items, so the Job can get a new Estimate. Both need the Estimate's `version`; both refuse an Estimate that is not a Draft with `400 estimate.not_draft`. **Tests first:** commit (a) has the failing tests, commit (b) has the code, `openapi.json` and the regenerated client. The Edit button, the form and the dialog (4.4-T2), the link and "This link has expired." (4.6/4.7) and Revise (4.11) are not built here.

- **Domain:**
  - `Estimate.Create` is split. Everything that turns the input items into the Estimate's state moves into one private method of `Estimate`, used by `Create` and the new `Update`: the item count check (1 to `MaxItems`), `GuardItem`, the `IsTaxRateMissing` check, the copy of the tax name and rate, the calculation of `Subtotal`, `Tax` and `Total`, and the new Line items with their `Position`. All checks run before any state changes, so a refused `Create` takes no number and a refused `Update` keeps the old items.
  - `Create` adds the number; `Update` replaces the items and raises `Version` by 1.
  - A new `GuardDraft()` on `Estimate` throws when the status is not Draft (as `Job.GuardDelete` does). `Update` calls it inside; the Delete handler calls it before `Remove`, so the rule is written once.
- **Application:**
  - two handlers, `UpdateEstimateCommandHandler` and `DeleteEstimateCommandHandler`;
  - the code `estimate.not_draft`, mapped from the Domain rule;
  - `EstimateValidator.ValidateItems` and `ValidateTaxRate` are reused as they are;
  - the mapping `EstimateItemInput` → `EstimateLineItemInput` moves out of `CreateEstimateCommandHandler` into a shared place, and so does the "save and read back" step.
- **Infrastructure:** `IEstimateRepository` gets `FindAsync` (with the Line items, through the isolation filter) and `Remove`; the save result also tells a stale version. No migration: no new column.
- **Api / Client:** two actions on `EstimatesController`, the code is published, `openapi.json` and the client are regenerated, and `error-messages.ts` gets one text.

## 2. Data flow
**Edit** (`PUT /api/estimates/{id}`, body `items` and `version`):
1. The client sends the full list of items, as in create, and the `version` it read. A body without `version`, or with it as text, is unreadable (`400 validation.failed` without field errors), as for a Job.
2. The handler loads the Estimate through the isolation filter. A missing and another Provider's Estimate give the same `404`.
3. A `version` older than the Estimate's → `409 resource.changed_elsewhere`.
4. A status other than Draft (Approved, Not approved, Canceled) → `400 estimate.not_draft`, with the error on `id`.
5. The item fields are checked in the same order as create: `items_required`, `too_many_items`, then every bad field at once. Then, only when the fields are valid, a Taxable item with a rate of 0 → `estimate.tax_rate_required` on `items`. Nothing is saved.
6. `Estimate.Update` replaces the Line items in the order sent, copies the tax name and rate from the Provider's current Settings, works out the Subtotal, Tax and Total with the same method as create, and raises `Version` by 1. With no Taxable item the tax values are null and Total = Subtotal, as in create.
7. One save. Number, `createdOn`, the Customer's name and phone, the address, the Job, `status` and the Provider's `LastEstimateNumber` stay as they were. The answer is `200` with the Estimate read back (the same body as `GET`).

**Delete** (`DELETE /api/estimates/{id}?version=N`):
1. The handler loads the Estimate; missing, already deleted and another Provider's → `404`.
2. A `version` older than the Estimate's → `409`; then a status other than Draft → `400 estimate.not_draft`.
3. The Estimate and its Line items are removed in one save. The Job's `estimate` is null from then on, and a new `POST` for that Job is allowed.
4. `LastEstimateNumber` is not touched, so the next Estimate gets E-0002, never E-0001 again. The answer is `204`.

| Endpoint | Success | Errors |
| --- | --- | --- |
| `PUT /api/estimates/{id}` | `200`, the Estimate with the new totals and `version` + 1 | `400` item codes, `estimate.tax_rate_required`, `estimate.not_draft`; `401`; `404`; `409` |
| `DELETE /api/estimates/{id}?version=N` | `204` | `400 estimate.not_draft`; `401`; `404`; `409` |

## 3. Alternatives

### A. The order of the checks on Edit
#### Option A: Fields first, then load (as `UpdateJob`)
- **Pros:**
  - The answer to bad input never depends on whether the Estimate exists.
- **Cons:**
  - A screen that missed a change (the Customer already answered) is told about field errors instead of the real state.

#### Option B: Not found, stale version, not a Draft, then the fields and the tax rate (as `CreateEstimate`)
- **Pros:**
  - The client reloads on the state errors first; the same order as create and 4.3-T1.
  - The Estimate is needed anyway to check the tax rate.
- **Cons:**
  - Bad input to a missing Estimate answers `404`, not `400`.

### B. The shared item, tax and totals code
#### Option A: A private method of `Estimate` (checks, tax copy, totals, new items), used by `Create` and `Update`
- **Pros:**
  - The rules live in one place and can't drift; named in the issue; `EstimateRules` stays as it is.
- **Cons:**
  - `Estimate` grows a little.

#### Option B: A public method in `EstimateRules`
- **Pros:**
  - Testable without an `Estimate`.
- **Cons:**
  - The copy of the Provider's tax settings is part of the entity's state, so `EstimateRules` would need a second set of arguments.

### C. How Edit replaces the Line items
#### Option A: Remove the old rows and add new ones with new ids
- **Pros:**
  - Simple: the list is exactly what was sent; `Position` is the order sent.
- **Cons:**
  - The Line item ids change on every save.

#### Option B: Match by position and update the rows in place
- **Pros:**
  - The ids of unchanged positions stay.
- **Cons:**
  - More code and more cases (fewer, more, reordered items) for no gain: the client sends the whole list and gets the new ids back.

### D. Where the "only a Draft" rule lives
#### Option A: `Estimate.GuardDraft()` in the Domain, used by `Update` and the Delete handler
- **Pros:**
  - Written once; `Update` is protected even if a handler forgets the check; as `Job.GuardDelete`.
- **Cons:**
  - One more exception type or rule to map to the code.

#### Option B: A status check in each handler
- **Pros:**
  - Simplest.
- **Cons:**
  - The rule lives in Application; `Update` could be called on an Approved Estimate.

### E. How Delete reaches the stale-version check
#### Option A: `version` as a query parameter, compared in the handler
- **Pros:**
  - As the issue says; a stale tab is told clearly; EF Core's `Version` token still catches a change between the load and the save.
- **Cons:**
  - A required query parameter; a missing one must be an error.

#### Option B: No version, only the token from the load (as `DeleteJob`)
- **Pros:**
  - No new parameter.
- **Cons:**
  - A Provider who looked at an old screen could delete an Estimate that was edited on another device without knowing it.

## 4. Chosen approach and why
1. **Check order: Option B.** The same order as create and 4.3-T1, and the state errors come first so the client can reload at once.
2. **Shared code: Option A.** One private method, as the issue asks, and wider than the tax: it holds every rule that turns the input items into state, so `Create` and `Update` can't differ. The money rules in `EstimateRules` and `ValidateTaxRate` are reused unchanged.
3. **Replacing items: Option A.** The client sends the whole list; new ids are returned in the answer. 4.4-T2 gives each form row its own local id anyway.
4. **Only a Draft: Option A.** `GuardDraft()` in the Domain, as `Job.GuardDelete`; the project keeps such rules in the Domain.
5. **Delete version: Option A.** The issue defines `?version=N`; a missing or non-numeric `version` is `400 validation.failed` without field errors, as for the body of `PUT`.
6. **Other choices:**
   - The `PUT` body reuses `CreateEstimateItemRequest` for its items and the size limit of create.
   - `estimate.not_draft` is published in `ErrorCodes`, with the field `id` (the Estimate's state, which the client can't fix in the form), as `job.locked`.
   - The Estimate's `Version` is raised by `Update`; the Job's `Version` is not (an Estimate never raises it).
   - The Provider's `Version` is not raised, because no number is taken, so Edit and Delete don't conflict with making another Estimate.
   - No Job status check: a Canceled Job already has a Canceled Estimate, so `not_draft` covers it.

## 5. Risks and impact
1. **Line item ids change:** the ids in `EstimateItemResponse` are new after each Edit. Nothing in the server refers to them; the client must not keep them between saves (4.4-T2).
2. **Totals on Edit:** Edit takes the current Settings. A Draft saved at 8.25% and edited after Settings changed to 9% gets 9%; an Approved one keeps 8.25%, because it can't be edited. A domain test and an Api test pin both.
3. **Concurrency:** two Edits, or an Edit and the Customer's answer, at the same moment: the `Version` concurrency token makes one save fail and the answer is `409`. The save result must tell this apart from a missing row. Delete after a failed save forgets the tracked Estimate, as the other handlers do.
4. **Deleting an Estimate with Line items:** the foreign key from the Estimate to the Job is `Restrict`, and the Line items are owned rows; the repository removes the Estimate, as `JobRepository.Remove` does, and one save deletes the items with it. A test on a real SQL Server pins it.
5. **Number never reused:** the counter is on the Provider, so a delete can't lower it. An Api test creates, deletes and creates again and expects E-0002.
6. **Security:** both endpoints go through the isolation filter; Provider B gets `404` on Provider A's Estimate for `PUT` and `DELETE`, the same body as for an id that doesn't exist. No token → `401`.
7. **The link (4.6/4.7):** a deleted Estimate's link must answer "expired". The link fields don't exist yet, so nothing is built here; the delete must not leave anything the future link lookup could still find.
8. **`openapi.json`:** `dotnet build` rewrites it; the regenerated client must be committed, or CI fails. The remarks of the new actions stay on one line, as on the other actions.
9. **CI:** commit (a) fails on purpose, so the pull request isn't merged before commit (b).

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0.
- EF Core 10.0.14 (no migration).
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3 (the regenerated client and one text in `error-messages.ts` only).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** Is "Pending" in the story and the mockups the Draft status? Should the chip say "Pending" or "Draft"? The server uses `Draft` either way; only the client text depends on the answer.
- **Requirements:** Is the text of `estimate.not_draft` "This estimate can't be changed any more." fine for both Edit and Delete?
- **Acceptance criteria:** Edit changes only the Line items. Should the Provider also be able to change the Customer or the address on the Estimate? Proposed: no, they stay as copied on create (the issue says so).
- **Future considerations:** The story says an edited Estimate "keeps its link and the link shows the new version". The link fields come in 4.6; the `Version` raised by Edit is what that story can use.

## 8. Estimate
3 Hours.

- failing tests (Domain `Update`, tax on Edit, handlers, Api for `PUT` and `DELETE`, number not reused, isolation) – 1 h;
- Domain `Update` and the shared tax code, two handlers, repository, error code, controller actions – 1.5 h;
- `openapi.json`, client regeneration, error text, full checks – 0.5 h.
