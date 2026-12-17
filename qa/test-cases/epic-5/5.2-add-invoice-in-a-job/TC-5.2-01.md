# TC-5.2-01: Add invoice opens a blank "New invoice" form with the Job's Customer and description

| Field | Value |
|---|---|
| **ID** | TC-5.2-01 |
| **Title** | Add invoice opens a blank "New invoice" form with the Job's Customer and description |
| **User story** | #255 · 5.2 Add an invoice in a Job without an Estimate |
| **Covers** | AC1, AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Fix leaking faucet` (see README) is open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the Estimate and Invoice parts | "No estimate yet." with **Add estimate**; "No invoice yet." with **Add invoice** |
| 2 | Tap **Add invoice** | The form opens full screen, with no tab bar: "‹ Job" and the title "New invoice" |
| 3 | Look at the top of the sheet | The company block; "Invoice" over "Number and date after Save · Due on receipt"; the Job's description `Fix leaking faucet` |
| 4 | Look at the For card; tap it | The name, phone and address of `QA Customer A`, as on the Job; plain text: no fields, no Customer picker, nothing opens |
| 5 | Look at the items and totals | Two empty grey rows "Item" and "$0.00 × 0"; Subtotal and Total $0.00, no tax line; **Choose items** filled blue |
| 6 | Look at the bottom | **Cancel** and **Save**; **Save** is inactive |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
