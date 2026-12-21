# Test run: Epic 6, the five new cases and the retest of BUG-032 and BUG-033 · 2026-12-21

The cases added on 18 Dec 2026 after comparing the app with the docs (see [the Epic 6 test cases](../../test-cases/epic-6/README.md)). The other 50 Epic 6 cases were run on 17 Dec: [Epic 6 run](../epic-6-2026-12-17/README.md).

## Environment

| Field | Value |
|---|---|
| **Date** | 2026-12-21 (the date in the app; the account's time zone is Eastern Time) |
| **Host** | Staging: `ca-service-provider-web.wittydesert-9c9708b2.swedencentral.azurecontainerapps.io` (the app offered "A new version is ready" at the start; the page was reloaded before the run) |
| **Browser** | Chrome on Windows 11. Part 1 (the new cases): DevTools device mode, viewport **394 × 852**, device pixel ratio 3. Part 2 (the retest): device mode was off, viewport 1536 × 639 (the desktop layout) |
| **Phones** | Second pass, all 10 cases, by the user: iPhone 15, iOS 26.6.2, Safari; Nothing Phone (4a), Android 17, Chrome |
| **Account** | Provider A of the [Epic 4 test data](../../test-cases/epic-4/README.md#test-data) (signed in by the user) |
| **Customer side** | The Customer link opened in the **same tab** as the Provider, then back to the app URL |
| **Run by** | QA-2 (first pass in Chrome); the user (the phone pass) |

**How it was run.** Taps were done with JavaScript clicks; field values were set through the field's input events. Jobs got the prefix **"R1 "**, as in the regression plan.

## Results

Passed **10** · Failed **0** · Blocked **0** · Not run **0** · Total **10**.

- **First pass** (Chrome, QA-2): Passed 10.
- **Phone pass** (both phones, the user): Passed 10, TC-6.2-09 with airplane mode. The notes in the tables are from the first pass.

### Part 1: the five new cases

| ID | Title | Status | Bug ID | Notes |
|---|---|---|---|---|
| TC-6.2-09 | Save in Edit expense with no signal shows the red banner with Try again and keeps the change | Passed | — | `R1 Fix fence gate`, `Materials` $175.00 → `50`. **No signal was simulated**: the page's network calls were made to fail (device mode has no airplane mode). The sheet stayed open with "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** inside the banner; `Materials` and 50.00 stayed in the fields. After the network came back, **Try again** closed the sheet: "Materials $50.00", Total $50.00, Profit $124.98. The red ⓘ wasn't checked by eye in Chrome. Confirmed with airplane mode on both phones by the user |
| TC-6.4-08 | After the Customer pays online the Job is Completed and the Profit stays and still changes with expenses | Passed | — | `R1 Repair gate`, I-0036. Before: "Profit $134.48". The Customer's page: **Pay $187.36**, **Pay** → "Paid 12/21/2026.", no expenses or Profit on it. The Job: **Completed**, "Paid 12/21/2026", the Invoice Paid; "Invoice (before tax)" $174.98, "Expenses" $40.50, "Profit $134.48" in green (rgb 30, 122, 60). After `Parking` $10: "Expenses" $50.50, "Profit $124.48" |
| TC-6.4-09 | When the expenses equal the Invoice before tax the result is "Profit $0.00" in green, not a Loss | Passed | — | `R1 Fix fence gate`, I-0037. `Materials` $174.98: "Profit $0.00" in green, 22 px bold, no minus. Changed to `175`: "Loss −$0.02" in red (rgb 180, 35, 24), 22 px bold, with the minus sign |
| TC-6.5-05 | A Canceled Job with no Invoice shows "Profit isn't counted for a canceled job.", not the no-invoice hint | Passed | — | `R1 Paint shed`. Before: "The profit shows once this job has an invoice.". **…** › **Cancel job** → "Cancel this job?" / "Its estimate and invoice will be canceled too." / **Keep job**, **Cancel job**. After: Canceled; only "Profit isn't counted for a canceled job.", grey, in a white card (radius 16 px); no numbers |
| TC-6.7-10 | The bell is only on the tab screens, and Back on Notifications returns to the screen it came from | Passed | — | The bell is on Home, Jobs, Customers and More. From Customers: Notifications with "‹ Customers"; back → Customers, highlighted at the bottom. From More: "‹ More"; back → More. **No bell** on a Job, an Invoice, Estimate E-0026, the QA Customer A card, Estimates & Invoices, Notifications, Archived customers, and the archived Customer card (its header reads "‹ Archived" and nothing on the right, as in epics.md, 18 Dec 2026) |

### Part 2: the cases of BUG-032 and BUG-033

| ID | Title | Status | Bug ID | Notes |
|---|---|---|---|---|
| TC-6.3-01 | With no expenses the part shows "No expenses yet." in a white card, and Add expense under it | Passed | BUG-033 | `R1 Install ceiling fan` with the standard Invoice added in the Job. Parts in order: Job, Customer, Visits, Estimate, Invoice, Expenses, Profit. "No expenses yet." grey (rgb 74, 83, 97) in a white card (radius 16 px, padding 12 px 16 px, one line, so centred), the same as "No estimate."; **Add expense** right under the card, a blue text link, left-aligned with **Add visit** |
| TC-6.4-01 | With no Invoice the Profit part shows only "The profit shows once this job has an invoice." | Passed | BUG-033 | `R1 Fix kitchen sink`. The line is grey in a white card, no numbers; the same after the standard Estimate E-0027 ($187.36) and after `Copper fittings` $25.50 |
| TC-6.4-02 | With an Invoice and no expenses the Profit equals the Invoice before tax, in green, with "Only you see the profit." | Passed | BUG-032 | `R1 Unclog drain`, the standard Invoice. "Invoice (before tax)" $174.98, "Expenses" $0.00, "Profit $174.98" in green. "Only you see the profit." with a lock icon (svg), grey, **outside the card, 8 px under it**; no divider under the Profit row; "Expected" nowhere |
| TC-6.4-06 | Deleting the Invoice brings back "The profit shows once this job has an invoice." | Passed | BUG-033 | `R1 Replace faucet`, the standard Invoice and `Fuel` $15: "Profit $159.98". Invoice › **Edit** › **Delete** → "Delete this invoice?" / **Keep invoice**, **Delete** → back on the Job: only the hint, grey, in a white card; "Fuel $15.00" still in Expenses |
| TC-6.5-01 | A Canceled Job shows only "Profit isn't counted for a canceled job." | Passed | BUG-033 | `R1 Replace water valve`: the standard Invoice, Pending, `Valve` $35 and `Fuel` $15, "Profit $124.98". After **Cancel job**: Canceled; only the line, grey, in a white card; no amount, no Loss |

**The rest of BUG-032 and BUG-033, checked the same day:**
- BUG-033: on `R1 Paint shed` (Canceled, no documents) "No estimate yet.", "No invoice yet.", "No expenses yet." and "Profit isn't counted for a canceled job." are all in white cards (radius 16 px).
- BUG-032, the Totals block: on Estimate E-0022 (Approved) the Total amount is 22 px bold (the word "Total" 18 px bold); under it "Approved" and "12/17/2026", 18 px regular, green; no "on". On Invoice I-0036 (Paid) the Total amount is 22 px bold; "Paid" and "12/21/2026" regular, green.

Both bugs are **Closed** in [the Epic 3](../../bugs/epic-3/README.md) and [the Epic 6](../../bugs/epic-6/README.md) bug lists.

## Observations

- Part 2 ran with device mode off (the desktop layout). The checks are colours, cards and positions inside a part, which are the same in both layouts; the user confirmed them on both phones.

## Deviations

- TC-6.2-09: in the first pass the no-signal state was simulated in the page; the phone pass used airplane mode.
- TC-6.2-09 used `R1 Fix fence gate` instead of `Repair garage door`: the case only needs a Job with one expense.
- TC-6.7-10: there were no archived Customers, so the test Customer **R1 Archive test** (`qa.archive.r1@example.com`) was added and archived. It stays archived on staging.
- The Customer's link was opened in the same tab, as in the 17 Dec run.

## Test data left on staging

| Job | State |
|---|---|
| R1 Repair gate | Completed: I-0036 Paid; expenses Copper fittings $25.50, Fuel $15.00, Parking $10.00 |
| R1 Fix fence gate | Active: I-0037 Pending; Materials $50.00 |
| R1 Paint shed | Canceled, no documents |
| R1 Install ceiling fan | Active: the standard Invoice, Pending, no expenses |
| R1 Fix kitchen sink | Active: E-0027 Pending; Copper fittings $25.50 |
| R1 Unclog drain | Active: the standard Invoice, Pending, no expenses |
| R1 Replace faucet | Active: Invoice deleted; Fuel $15.00 |
| R1 Replace water valve | Canceled: the Invoice canceled; Valve $35.00, Fuel $15.00 |

Customer **R1 Archive test**, archived. The bell of Provider A has no new notifications (the "paid" notification of I-0036 was opened during TC-6.7-10).
