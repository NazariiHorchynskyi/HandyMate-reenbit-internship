# TC-5.6-01: Add invoice opens a blank "New invoice" form with the Job field; Save inactive

| Field | Value |
|---|---|
| **ID** | TC-5.6-01 |
| **Title** | Add invoice opens a blank "New invoice" form with the Job field; Save inactive |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. More › **Estimates & Invoices** › the **Invoices** tab is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add invoice** (pinned at the bottom) | The form opens full screen, with no tab bar: "‹ Invoices" and the title "New invoice" |
| 2 | Look at the top of the form | A **Job \*** field showing "Choose job ›" |
| 3 | Look at the sheet | The company block of `QA Handy Services`; "Number and date after Save · Due on receipt"; the For card "For: Customer's data appears after Job is chosen." |
| 4 | Look at the items and totals | Two empty grey rows "Item" and "$0.00 × 0"; Subtotal and Total $0.00, with no tax line (it shows with the first Taxable item); **Choose items** filled blue |
| 5 | Look at the bottom | **Cancel** and **Save**; **Save** is inactive |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
