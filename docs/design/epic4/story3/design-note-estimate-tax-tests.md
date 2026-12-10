# Design Note: 4.3-T2. Tests: Tax line, totals and "Set up tax rate" on the Estimate form
**Task:** [4.3-T2 Tax line, totals and "Set up tax rate" on the Estimate form](https://github.com/Reenbit/camp-2026-mmartsinko/issues/381) (Story 4.3: "Tax and totals on an Estimate", #246)  
**Author:** Roman Melnychuk  
**Date:** 2026-12-02

## 1. What this touches
**Client only, tests first**, step 2 of 3 of the card (layouts, then failing tests, then the build). The failing Vitest tests for the card's step 2 "Tests", written against the approved layouts (`layouts/estimate-tax/`, `design-note-estimate-tax-layouts.md`, section 4), with the stubs they need. Nothing is built.

**Base.** `task/estimate-tax-tests-#381` from `task/estimate-tax-layouts-#381`, with `origin/feature/4.3-tax-and-totals-on-an-estimate` merged in (4.3-T1: the stored totals and `estimate.tax_rate_required`; the 4.1-T2 form; the 4.2-T2 picker). 4.2-T3 (Line items on the form, Andriy) is not read or used.

**What the BA settled (2 Dec 2026):** the screen is "Tax & Time zone"; no "from Settings" under the tax line (the card still has it, so the tests check it is absent); the pop-up closes with ✕, Esc and a tap outside; More is active on Settings. The form's items button becomes "Choose items" in 4.2-T3, so no test reads its label.

**Not in this task:** building anything (step 3); the Line item stepper and removal UI (4.2-T3); Edit and Delete (4.4); the Customer's page (4.6/4.7).

## 2. Data flow
What the tests describe (the build makes it true):
1. The form opens and reads the Job and the Company profile, as in 4.1-T2; the profile's `taxName` and `taxRate` are the tax settings (the API gives `taxRate` 0 for "not set", the rate of a new account).
2. On every change of the form's Line items, `estimateTotals(items, rate)` works out in whole cents: Subtotal = Σ unit price × quantity; tax = rate % of the Taxable items, rounded half-up to the cent, or none with no Taxable item or a rate of 0; Total = Subtotal + tax.
3. The totals block shows Subtotal, the tax line "Sales tax (8.25%)" and its amount (only when there is tax), then Total. Nothing in it can be tapped.
4. Save with a Taxable item and the rate 0 sends nothing and shows the pop-up "Set up tax rate" with **Go to Settings** focused; a `400 validation.failed` with `estimate.tax_rate_required` from the server shows the same pop-up. ✕, Esc and a tap outside close it, and the form is as it was.
5. **Go to Settings** opens `/more/tax-and-time-zone` with "‹ Estimate" (the return target in router state). After the rate is saved there, "‹ Estimate" opens the form again with the same Line items and quantities; the profile is read again and the new tax line shows.
6. Opened from More, Tax & Time zone keeps ← Back. The Job screen's Estimate row shows the stored Total.

## 3. Alternatives

### A. Where the round-trip tests run
#### Option A1: a new spec with the app's own routes and the real shell
- **Pros:**
  - The real header ("‹ Estimate" and ← Back), the real Tax & Time zone page with its shell-provided service, the real Job screen behind the form; the same set-up as `tax-and-time-zone-page.spec.ts`.
  - The 909-line 4.1-T2 spec stays as it is, except the totals lines the card changes.
- **Cons:**
  - A second form harness (session, `MeClient`, `ProvidersClient` and the two services stubbed).
#### Option A2: add the tests to `estimate-form-page.spec.ts`, with the More routes and `TaxAndTimeZoneService` added to its stand-in host
- **Cons:**
  - The stand-in host is not the shell: Settings would be tested in a frame the app never has; the spec grows past 1,300 lines.

### B. Where the totals block lives
#### Option B1: keep `features/estimates/estimate-totals/` and give it the tax line
- **Pros:**
  - The form, the Estimate screen and the Customer's page all draw through `EstimateSheet` in this feature (client rules), so nothing has to move.
- **Cons:**
  - If the Customer's page becomes its own feature, the block moves to `shared/estimates/` then.
#### Option B2: move it to `shared/estimates/` now
- **Cons:**
  - A move with no behaviour in a tests PR, for a page that is not designed yet.

### C. The pop-up
#### Option C1: the shared `ConfirmDialog` with a one-button look: the main button and ✕ "Close" in place of the keep button, the focus on the main button
- **Pros:**
  - The card's build ("the shared dialog with one main button and a close control"); its scrim, Esc, focus trap and `inert` come for free.
- **Cons:**
  - One more input on a shared component.
#### Option C2: a dialog of the Estimate feature
- **Cons:**
  - Copies the focus and `inert` handling of the shared dialog.

## 4. Chosen approach and why
1. **Tests: A1**, a new `estimate-form-tax.spec.ts`. **Reason:** the card's round trip crosses two features and the shell's header; only the real shell shows it as the user sees it.
2. **Totals block: B1.** **Reason:** every reuser draws through `EstimateSheet` of this feature.
3. **Pop-up: C1.** **Reason:** the card's build. The tests find it by role (`dialog` or `alertdialog`) and its name, so the markup is the build's.
4. **Stubs** (each compiles and does nothing yet, so every new test fails on an assertion):
   - `features/estimates/estimate-money.ts`: `estimateTotals(items, rate)` → `{ subtotal, tax, total }` in whole cents (`tax` null for no tax); the stub returns `{ 0, null, 0 }`. `EstimateTaxSettings` (`name?`, `rate`).
   - `EstimateTotals` (the block): a new input `taxLine` (`EstimateTaxLine | null`: `name?`, `rate` in percent, `amount` in USD), not used yet; the build drops the "Tax $0.00" placeholder row.
   - `EstimateSheet`: a new input `taxSettings` (`EstimateTaxSettings | null`), not used yet; the form passes the profile's, the Estimate screen the stored name and rate.
   - `ConfirmDialog`: a new input `closable` (C1), not used yet.
   - `shared/history/return-target.ts`: `ReturnTarget` (`label`, `url`), `RETURN_TARGET_KEY` (the router state key) and `returnTargetOf(state)`, which returns `null` for now. Shared, as the form writes it and Tax & Time zone reads it, and features don't import each other.
   - **The draft kept over the trip:** no stub; the tests check only that the items come back, so the build chooses the service and its scope.
5. **How the tests look:** as in 4.1-T2: found by role, accessible name and visible text; the scrim by its class `scrim`, as in the shared dialog's own specs. "No tax line" is one pattern, `TAX_LINE` in `estimates.testing.ts`: "Tax" or "Sales tax" followed by its rate or amount, so the Line items' "Taxable" and "Not taxable" don't count. Line items reach the form through the sheet's `items` model (`giveItems`), as in 4.1-T2. Amounts are the layouts' made-up data.

### 4.1 `estimateTotals` (`estimate-money.spec.ts`, 4 new, 10 runs)
- **rounding** (one table, 7 runs): the card's $90 at 8.25% → $7.43 (7.425), $10 at 8.25% → $0.83 (0.825), $1 at 0.5% → $0.01 (0.005), $0.06 at 8.25% → $0.00 (0.00495); and three of 4.3-T1's server cases: $90 at 8.875% → $7.99, $0.05 at 10% → $0.01, $0.50 at 1.001% → $0.01;
- Subtotal, tax and Total in whole cents with quantities: 3 × $12.35 not taxable and 2 × $90.00 taxable at 8.25% → 21705, 1485, 23190;
- no Taxable item → no tax, Total = Subtotal, even with a rate; and no items → 0, no tax, 0 (one test: the stub already gives the second);
- a Taxable item and the rate 0 → no tax, Total = Subtotal.

### 4.2 The totals block (`estimate-totals/estimate-totals.spec.ts`, 5 new, 8 runs)
- Subtotal, "Sales tax (8.25%)" $7.43, Total $282.43 in this order, and no "from Settings";
- the rate without extra zeros (table, 4 runs): 8.25 → "8.25%" (stored as 8.250), 8 → "8%" (8.000), 8.5 → "8.5%", 8.875 → "8.875%";
- no tax name → "Tax (8.25%)";
- nothing in the block can be tapped or changed: no link, button, field, `tabindex` or `contenteditable`;
- no tax line → Subtotal and Total only, no "Tax".

### 4.3 The form (`estimate-form-page/estimate-form-tax.spec.ts`, 9 new, 11 runs)
The app's routes and shell; the Job screen, then the form, as Add estimate does; the profile with "Sales tax" 8.25% unless a test says otherwise.
- no Taxable item → no tax line, Subtotal and Total $185.00;
- **live update** through the sheet's `items` model: two untaxed items ($185.00, no tax line) → Mulch added ($275.00, $7.43, $282.43) → its quantity 2 ($365.00, $14.85, $379.85) → Hedge trimming removed ($245.00, $14.85, $259.85), each right after the change;
- the rate 0 (a new account, no name) and a Taxable item: no tax line before Save; Save sends nothing; the pop-up "Set up tax rate" with "This estimate has taxable items, but your tax rate isn't set up yet.", **Go to Settings** focused, and a control named "Close"; no banner;
- the server's `400 validation.failed` with `estimate.tax_rate_required` on `items` → the same pop-up, no banner, the form stays;
- no Taxable item and the rate 0 → no tax line, and Save sends the items once and opens the Estimate as usual;
- closing the pop-up (table: ✕, Esc, the scrim; 3 runs): the pop-up goes, the URL, the items and Subtotal stay, Save is active, nothing is sent, no banner;
- **Go to Settings** → `/more/tax-and-time-zone`, the header has "‹ Estimate" and no ← Back, and no "Discard changes?" shows;
- the round trip: Lawn mowing, Mulch and Garden soil × 2 on the form, rate 0 → Go to Settings → "Sales tax" 8.25 typed and saved → "‹ Estimate" → the form with the three items in order, the profile read again, "Sales tax (8.25%)" $9.41 and Total $188.41 (9.405 rounds up); Save then sends the same three items with their quantities;
- opened from More: ← Back and no "‹ Estimate", also when opened from More again after a trip from the Estimate.

### 4.4 Existing tests that change
- `estimates.testing.ts`: `companyProfile()` has "Sales tax" at 8.25% (the layouts), because `ITEMS` has a Taxable item and every 4.1-T2 Save test would hit the pop-up with the rate 0; `savedEstimate()` gets the stored values 4.3-T1 answers ($275.00, "Sales tax", 8.25, $7.43, $282.43).
- `estimate-form-page.spec.ts`:
  - "shows the sheet top to bottom as in the layouts…": "Tax" leaves the order (no Line items, no tax line); stays green.
  - "with no Line items shows two empty rows, Subtotal, Tax and Total $0.00…" → Subtotal and Total $0.00 and no tax line (the placeholder row is gone).
  - "with Line items makes Save active, with Subtotal and Total $275.00, Tax $0.00…" → Subtotal $275.00, "Sales tax (8.25%)" $7.43, Total $282.43.
- `estimate-page.spec.ts`, "shows the number, Draft, … and the totals": "Tax $0.00" and Total $275.00 → "Sales tax (8.25%)" $7.43 and Total $282.43 (the stored values, in the shared block).
- `estimate-sheet.spec.ts`, "counts unit price × quantity in cents: … with Tax $0.00" → with no tax settings, no tax line and Total = Subtotal.
- `estimate-part.spec.ts` (the Job screen's Estimate row): the fixture's `total` 275 → 282.43, so the row shows the Total and not a Subtotal; stays green, since 4.3-T1 already reads `total`.

No other test changes. **Red and green:** all 18 new tests (29 runs) fail on an assertion until the build; of the 6 changed, 4 fail and 2 stay green (the order test and the Job screen's row, which 4.3-T1 already built). The new "no Taxable item and rate 0" and "from More" tests also check a part that already works (Save sends; ← Back), so they fail only on their new part (no tax line; after a trip).

### 4.5 The BA's open questions (card, "Open")
- **Closing the pop-up (✕, Esc, a tap outside):** the card's step 2 lists all three, so all three are tested.
- **More active on Settings opened from the Estimate:** the card's step 2 has no test for it; it follows from the route below More, so it is left to the manual check.

### 4.6 PR size
4.2-T2 tests (10 new tests and two specs rewritten, 48 runs, about +500/−150 with its note) and 4.1-T2 tests (36 tests, about +1,500, split into two stacked PRs) are the closest. Here: 18 new and 6 changed tests, one new harness; about +900/−30 with this note (the form spec about 420, the two small specs about 210, stubs about 60, this note about 170): **one PR**, under the 1,000 limit. If it goes over, split it as 4.1-T2: **1)** this note, the stubs, `estimateTotals` and the block specs and the changed tests; **2)** on top, `estimate-form-tax.spec.ts`. Two commits either way, each compiling.

## 5. Risks and impact
1. **CI red by design** until the build: the PR must not reach a long-lived branch alone.
2. **The tests fix some build choices:** `estimateTotals` in `estimate-money.ts` with cents and `tax` null; the block's `taxLine` input; the URL `/more/tax-and-time-zone`; the profile as the source of the tax settings, read again on return; "Close" as the ✕'s name; the class `scrim`. The markup inside is free.
3. **The fixture's tax rate:** `companyProfile()` at 8.25% changes what the 4.1-T2 specs run with; their Save tests stay green only because the build lets a set rate through.
4. **The Estimate screen and stored values:** the screen must show the stored Subtotal, tax and Total. If the build works them out again from the stored rate and items, they agree today (same rule as 4.3-T1), but a later change to the rule would split them; the test pins only the text.
5. **4.2-T3 in parallel:** it changes the sheet's rows and the items button; the tests feed items through the `items` model and never read the button, so a merge should touch only the sheet's template.
6. **The rename (#382):** no test reads the Settings title, so it lands in either order.
7. **jsdom has no layout:** the two-row "‹ Estimate" header, the dimmed form, 200% text and More active are for the manual check.

## 6. Technologies
- Angular – 22.2.4, TypeScript – 6.0.3, RxJS – 7.8.2.
- Vitest – 5.0.5, jsdom – 30.1.3; Angular `RouterTestingHarness`, `SpyLocation`.
- NSwag-generated client with 4.3-T1's fields (`EstimateResponse.subtotal`, `taxName`, `taxRate`, `tax`, `total`; `EstimateSummaryResponse.total`; `ApiFieldErrorCode.Estimate_tax_rate_required`).

## 7. Questions for the BA/QA intern
None. The card's two open questions are answered (section 4.5).

## 8. Estimate
45 min, compared with 4.2-T2 tests (10 new tests and two rewritten specs, estimated 45 min) and 4.1-T2 tests (36 tests, estimated 40 min): 18 new tests, a new harness with the real shell, and 6 changed tests.

- design note – 15 min;
- stubs, `estimateTotals` and block specs, changed tests – 10 min;
- the form spec with the round trip – 15 min;
- `npm run check`, fixes – 5 min.
