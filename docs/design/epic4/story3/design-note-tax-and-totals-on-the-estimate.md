# Design Note: 4.3-T1. Tax and totals on the Estimate (server)
**Task:** [4.3-T1 Tax and totals on the Estimate (server)](https://github.com/Reenbit/camp-2026-mmartsinko/issues/380) (Story 4.3: "Tax and totals on an Estimate")  
**Author:** AndriyKravchenko321321  
**Date:** 2026-12-02

## 1. What this touches
When `POST /api/jobs/{jobId}/estimates` saves an Estimate, the server copies the tax name and rate from `Provider.TaxSettings`, works out `Subtotal`, `Tax` and `Total`, and stores them. `GET /api/estimates/{id}` returns them, and the Job's `estimate` summary returns `total` instead of `subtotal`. **Tests first:** commit (a) has the failing tests, commit (b) has the code, the migration, `openapi.json` and the regenerated client. The form, the tax line and the pop-up (4.3-T2), Edit and Save (4.4) and the Customer's page (4.6/4.7) are not built here.

- **Domain:** `EstimateRules` gets the money rules (subtotal, taxable sum, `CalculateTax` with `MidpointRounding.AwayFromZero`). `Estimate` gets `TaxName`, `TaxRate`, `Subtotal`, `Tax`, `Total`; `Estimate.Create` fills them (4.4 calls the same method).
- **Application:** code `estimate.tax_rate_required` and a validator check on `items`; `EstimateDetails` gets the five values; `EstimateSummary` returns `Total`.
- **Infrastructure:** the five columns and one migration; the reader and `JobRepository` read the stored values.
- **Api / Client:** the code is published, the DTOs change, the client is regenerated and `error-messages.ts` gets one text.

## 2. Data flow
1. The client sends the same body as before, with no tax fields. The server reads the Provider's Settings.
2. The checks keep their order: `404`, `job.locked`, `job.completed_locked`, `409`, `items_required`, `too_many_items`, the item fields.
3. **New:** if the item fields are valid, an item is Taxable and the rate is 0 (not set up, or 0%), the answer is `400 validation.failed` with `estimate.tax_rate_required` on `items`. Nothing is saved and no number is used. With no Taxable item and a rate of 0, the Estimate saves as usual.
4. `Estimate.Create` copies the tax name and rate, then works out, in `decimal`: Subtotal = sum of quantity × unit price; Tax = rate ÷ 100 × sum of the Taxable items, rounded half-up to the cent; Total = Subtotal + Tax.
5. With no Taxable item, `tax`, `taxName` and `taxRate` are null and Total = Subtotal, even when a rate is set. A rate without a name gives `taxName` null.
6. The Estimate is saved with the Provider's new number, as before.
7. `GET` returns the stored values, never a recalculation, so a later change in Settings changes nothing. `GET /api/jobs/{id}` returns the stored `total`.

| Endpoint | Field | Change |
| --- | --- | --- |
| `GET /api/estimates/{id}`, `POST` answer | `subtotal`, `taxName`, `taxRate`, `tax`, `total` | New; the last three tax values are null with no Taxable item |
| `GET /api/jobs/{id}` | `estimate.subtotal` | Removed; `estimate.total` instead |
| `POST /api/jobs/{jobId}/estimates` | `items` | Also `estimate.tax_rate_required`: "Set up your tax rate in Settings." |

## 3. Alternatives

### A. Where the money rules live
#### Option A: Domain (`EstimateRules`, called by `Estimate.Create`)
- **Pros:**
  - One place, reused by Edit in 4.4; the Domain can't store wrong totals.
- **Cons:**
  - `Estimate.Create` grows a little.

#### Option B: Application handler, numbers passed to `Estimate.Create`
- **Pros:**
  - `Estimate.Create` keeps its signature.
- **Cons:**
  - Edit in 4.4 could forget to recalculate.

### B. Old Estimates in the migration
#### Option A: backfill `Subtotal` and `Total` from the Line items, tax null
- **Pros:**
  - Money columns can be NOT NULL; right for old rows, saved without tax.
- **Cons:**
  - A small SQL update in the migration.

#### Option B: nullable columns, no backfill
- **Pros:**
  - Simpler migration.
- **Cons:**
  - The client must handle a null total for ever.

### C. Precision of the money columns
#### Option A: `decimal(11,2)` as in the issue
- **Pros:**
  - Matches the issue.
- **Cons:**
  - Holds up to $999,999,999.99, but the Total can reach about $2 billion for one item and about $40 billion with 20; the save would fail.

#### Option B: `decimal(13,2)`
- **Pros:**
  - Holds the largest allowed Total; same 9 bytes in SQL Server.
- **Cons:**
  - Differs from the issue text.

## 4. Chosen approach and why
1. **Money rules: Option A (Domain).** 4.4 calls the same method, and the Domain owns such rules, as for the Line item limits.
2. **Old rows: Option A.** The Estimates were saved without tax, so the backfill is exact and the client never sees a null total.
3. **Precision: Option B, `decimal(13,2)`.** Agreed with the developer: `(11,2)` can't hold a Total the limits allow, and the wider column costs nothing.
4. **Other choices:**
   - The Job summary reads the stored `Total`, so the Job and the Estimate always match.
   - The rate check runs before the number is taken and only when the item fields are valid, with a guard in the Domain behind it.

## 5. Risks and impact
1. **Job summary:** `estimate.subtotal` is removed. No client code outside the generated client reads it, but the regenerated client must be committed or CI fails.
2. **Migration on staging:** the new columns are added with a default, filled from `EstimateLineItems`, then the default is dropped. A test on a database with an existing Estimate pins the backfill.
3. **Rounding:** the rule lives only in the Domain; the client tests use the same cases, so the form's live totals (4.3-T2) equal the server's.
4. **Isolation:** the settings come from the signed-in Provider's own row; a two-Provider test pins it.
5. **Order of checks:** an Api test pins that `job.locked` and `409` still come before the tax check.
6. **No name with a rate:** `TaxSettings.Create` requires a name above 0%, so this can only be old or hand-written data; the Domain still handles it and the client shows "Tax".
7. **CI:** commit (a) fails on purpose, so the pull request isn't merged before commit (b).

## 6. Technologies
- .NET SDK 10.0.403, ASP.NET Core Web API 10.0.
- EF Core 10.0.14, `dotnet-ef` 10.0.14 (one migration).
- xUnit 2.9.3, NSubstitute 6.2.0, Testcontainers.MsSql 4.16.0, Microsoft.AspNetCore.Mvc.Testing 10.0.14.
- Microsoft.AspNetCore.OpenApi 10.0.14, NSwag 14.7.1.
- Angular 22.2.4, TypeScript 6.0.3, Vitest 5.0.5 (regenerated client and one text only).
- No new packages.

## 7. Questions for the BA/QA intern
- **Requirements:** Is "Pending Estimate" in the story the Draft status? Proposed: yes.
- **Testing:** A Taxable item with a rate of 0 and one with no rate at all both give `estimate.tax_rate_required`. Confirm the client pop-up covers both.
- **Future considerations:** Should Invoices reuse the same rules? Proposed: yes, as a shared Document rule when Invoices are built.

## 8. Estimate
2 Hours.

- failing tests (rounding cases, Domain, handler, Api, migration backfill, isolation) – 0.5 h;
- Domain rules, validator, error code, mapping, migration, readers – 1 h;
- `openapi.json`, client regeneration, error text, full checks – 0.5 h.
