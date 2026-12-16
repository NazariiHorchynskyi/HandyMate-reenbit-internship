# TC-5.1-02: The Invoice has the Estimate's items and tax and the Job's Customer; no Photos

| Field | Value |
|---|---|
| **ID** | TC-5.1-02 |
| **Title** | The Invoice has the Estimate's items and tax and the Job's Customer; no Photos |
| **User story** | #254 · 5.1 Invoice created automatically when the Estimate is approved |
| **Covers** | AC1, AC2, AC5, AC8 |
| **Priority** | High |
| **Pre-conditions** | TC-5.1-01 done: the Job has the Approved Estimate and the Pending Invoice |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the Job tap the Invoice row | The Invoice screen: **Pending**; I-NNNN; "Created MM/DD/YYYY · Due on receipt" |
| 2 | Look at the For card | The name, phone and address of `QA Customer A`, as on the Job |
| 3 | Look at the items and totals | `AC repair` $150.00 × 1, Taxable; `Copper pipe 1/2"` $12.49 × 2, Not taxable; Subtotal $174.98; Sales tax (8.25%) $12.38; Total $187.36 |
| 4 | Scroll to the end | No Photos part |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
