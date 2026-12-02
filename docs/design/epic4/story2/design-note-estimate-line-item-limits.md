# Design Note: 4.2-T1. Estimate Line item limits
**Task:** [4.2-T1 Estimate Line item limits](https://github.com/Reenbit/camp-2026-mmartsinko/issues/360) (Story 4.2: "Line items on an Estimate")  
**Author:** NazariiHorchynskyi  
**Date:** 2026-12-01

## 1. What this touches
The server limits for a new Estimate's Line items on `POST /api/jobs/{jobId}/estimates`, plus publishing the Line item error codes to the client. **Tests first:** commit (a) has the failing tests, commit (b) has the code, the migration, `openapi.json` and the regenerated client. The Item picker (4.2-T2), the Line item rows, stepper and totals (4.2-T3) and tax (4.3) are not built here.

- **Domain:** `EstimateRules` gets `MaxItems = 20` and `QuantityMax = 999`. `IsValidQuantity` becomes `1..999`. `Estimate.Create` also refuses more than 20 items, as a guard.
- **Application:** `EstimateErrorCodes.TooManyItems` (`estimate.too_many_items`). `EstimateValidator` checks the count right after `estimate.items_required`.
- **Infrastructure:** `EstimateConfiguration` adds `CK_EstimateLineItems_Quantity` (`[Quantity] BETWEEN 1 AND 999`) on `EstimateLineItems`, built from `EstimateRules`, and one migration, `AddEstimateLineItemQuantityCheck`.
- **Api:** `ErrorCodes` publishes `estimate.too_many_items` and the nine `estimate.item_*` codes. The DTO comments give the new limits.
- **Client:** the regenerated API client and ten new texts in `error-messages.ts`.
- **Docs:** the contract table in the 4.1-T1 design note (`items` and `items[].quantity` rows) and the deferred-work entry on the quantity limit, which is closed.

## 2. Data flow
1. The client sends `POST /api/jobs/{jobId}/estimates` with `items[]`, the same body as in 4.1-T1.
2. The handler's checks keep their order: `404`, `job.locked`, `job.completed_locked`, `409 estimate.already_exists`, `estimate.items_required`, then **new:** more than 20 items gives `400 validation.failed` with `estimate.too_many_items` on `items`, and the item fields are not checked.
3. Each item is checked as before. `quantity` must now be from 1 to 999: `0`, a negative value or `1000` gives `estimate.item_quantity_out_of_range` on `items[i].quantity`. All bad fields are still reported at once.
4. Nothing is saved on any error, so no Estimate number is used. Valid input is saved and answered `201` as before. The database also refuses a quantity outside 1 to 999 (`CK_EstimateLineItems_Quantity`), as a last guard behind the Domain.
5. The client gets every code in the generated `ApiProblemDetailsCode` and shows its text from `ERROR_MESSAGES`.

### Contract changes

| Field | Was | Now |
| --- | --- | --- |
| `items` | At least 1 | 1 to 20; above 20 is `estimate.too_many_items` on `items` |
| `items[].quantity` | `> 0` | 1 to 999, whole number; outside is `estimate.item_quantity_out_of_range` |

**Published codes and proposed texts** (name, price, type and tax texts reuse the My Items ones):

| Code | Text |
| --- | --- |
| `estimate.too_many_items` | "An estimate can have up to 20 items." (from #245) |
| `estimate.item_name_required` | "Add an item name." |
| `estimate.item_name_too_long` | "Use 100 characters or fewer." |
| `estimate.item_name_invalid` | "Keep the item name on one line." |
| `estimate.item_price_required` | "Enter a price." |
| `estimate.item_price_out_of_range` | "Enter a price from $0.00 to $999,999.99." |
| `estimate.item_type_required` | "Choose Service or Material." |
| `estimate.item_taxable_required` | "Choose Taxable or Not taxable." |
| `estimate.item_quantity_required` | "Enter a quantity." |
| `estimate.item_quantity_out_of_range` | "Enter a quantity from 1 to 999." |

With these limits the largest subtotal is 20 × 999 × $999,999.99 ≈ $19.98 billion. That fits `decimal(18,2)` and is far below the exact range of JavaScript numbers (about 9 × 10^15), so the deferred-work risk from 4.1-T1 is closed.

## 3. Alternatives

### A. Where the limits live
#### Option A: constants in `EstimateRules`, used by the validator and guarded in `Estimate.Create`
- **Pros:**
  - One source for both numbers. This is the same pattern as the Visit limit (`Job.AddVisit` throws `TooManyVisits`).
  - The Domain can't build an Estimate that breaks the rule, even if a future caller skips the validator.
- **Cons:**
  - The same check runs in two places, and the Domain guard needs a test of its own.

#### Option B: only in `EstimateValidator`
- **Pros:**
  - Smallest change.
- **Cons:**
  - The Domain would accept 21 items or a quantity of 1,000,000. That is the gap the deferred work records.

### B. What to report with more than 20 items
#### Option A: stop at `estimate.too_many_items`, as `estimate.items_required` does
- **Pros:**
  - Matches the issue ("checked right after `estimate.items_required`").
  - The body is bounded: a request with thousands of items never produces thousands of field errors.
- **Cons:**
  - Item field errors show only after the count is fixed. The form never sends more than 20, so a person won't see this.

#### Option B: report the count error and every item error together
- **Cons:**
  - An unbounded error list from an oversized body, and it doesn't match the issue.

### C. A database CHECK on the quantity range
#### Option A: no CHECK, no migration
- **Pros:**
  - No migration. The Domain guard already holds the rule, and `CatalogItems` price limits aren't in the database either.
- **Cons:**
  - A direct SQL write could store a quantity outside the range.

#### Option B: `CHECK (Quantity BETWEEN 1 AND 999)`
- **Pros:**
  - The database enforces the rule too.
- **Cons:**
  - A migration for a rule the BA may still change, and staging rows would have to be checked first.

## 4. Chosen approach and why
1. **Where the limits live: Option A.** It follows the existing Visit-limit pattern and closes the deferred gap in the Domain, not only at the edge.
2. **More than 20 items: Option A.** It is what the issue asks for and keeps the error list bounded.
3. **Database CHECK: Option B.** The developer chose it: the database guards the rule too, as `CK_Estimates_Status` does for the status. The constraint SQL is built from `EstimateRules` (like `StatusCheckSql`), so a later change to the limit is a new migration that comes from one constant.
4. **Texts:** reuse the My Items wording for the shared rules, so one rule always reads the same. The count text is the one in Story 4.2 (#245). The quantity texts are new and need BA confirmation (section 7).

## 5. Risks and impact
1. **Backward compatibility:** a client that sends a quantity above 999 or more than 20 items now gets `400`. No screen sends Estimates yet (the form is 4.1-T2 and 4.2), so nothing breaks. Saved Estimates are covered by the new CHECK, so see risk 6 before deploying.
2. **Published codes:** after this task `ERROR_MESSAGES` must have a text for every new code, or the client doesn't compile. That is the point of the `Record`, and the existing test that every code has a text covers it.
3. **Contract drift:** `openapi.json` and the generated client must be rebuilt and committed in commit (b), or CI fails on the diff check.
4. **Order of checks:** an Api test pins that 21 items on a Canceled Job still give `job.locked` and 21 items on a Job with an Estimate still give `409`, so the new check doesn't jump ahead of them.
5. **CI:** commit (a) fails the checks on purpose, so the pull request isn't merged before commit (b).
6. **Migration on staging:** adding the CHECK fails if a saved Line item already has a quantity outside 1 to 999. Before deploying, run `SELECT COUNT(*) FROM EstimateLineItems WHERE Quantity NOT BETWEEN 1 AND 999` on staging. If it finds rows, fix them by hand or recreate the test data, because the migration doesn't change data. Locally, `docker compose down -v` clears the database.
7. **Changing the limit later:** a new limit needs a migration that drops and re-adds the CHECK. The Domain, the validator and the CHECK must change together. An Infrastructure test pins that the database refuses `0` and `1000` and saves `999`.
8. **Client stepper:** the + button must stop at 999 in 4.2-T3, or a user can reach a value the server refuses. That is outside this task, so it is noted for 4.2-T3.

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0.
- EF Core 10.0.14, `dotnet-ef` 10.0.14 (one migration).
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3, Vitest 5.0.5.
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** The quantity limit is 999 (BA answer to #360). Is "Enter a quantity from 1 to 999." the right text under the field?
- **Requirements:** Is "Enter a quantity." right for an empty quantity? The stepper always holds a number, so this text is mainly a server guard.
- **Acceptance criteria:** Should the same limits (20 items, quantity up to 999) apply to Invoices later? Proposed: yes, with the same `EstimateRules` constants moved to a shared Document rule when Invoices are built.

## 8. Estimate
3 Hours.

- failing tests (Domain, validator, handler, database CHECK, Api, client texts) – 1 h;
- rules, validator, Domain guard, published codes – 0.5 h;
- CHECK constraint and migration – 0.5 h;
- `openapi.json`, client regeneration, ten texts – 0.5 h;
- updates to the 4.1-T1 note contract and deferred work, full checks – 0.5 h.
