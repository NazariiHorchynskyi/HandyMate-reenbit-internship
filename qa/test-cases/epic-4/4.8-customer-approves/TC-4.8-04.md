# TC-4.8-04: Approving creates a Pending Invoice on the Job with the same items and tax

| Field | Value |
|---|---|
| **ID** | TC-4.8-04 |
| **Title** | Approving creates a Pending Invoice on the Job with the same items and tax |
| **User story** | 4.8 Customer approves the Estimate |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Estimate of `Fix AC unit` was approved in TC-4.8-02. Story 5.1 is on staging |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Fix AC unit`; look at the Invoice part | One row "Invoice I-NNNN" with the **Pending** label and $187.36; no "No invoice yet." |
| 2 | Tap the Invoice row | The Invoice screen: For `QA Customer A`, `14 Oak St, Austin, TX 78701`, `(512) 555-0147`; `AC repair` $150.00 × 1, Taxable; `Copper pipe 1/2"` $12.49 × 2, Not taxable; Subtotal $174.98; Sales tax (8.25%) $12.38; Total $187.36 |
| 3 | Go back to the Job | Still only one Invoice row; the Estimate row is still **Approved** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: steps 1 and 3 passed; step 2 can't be checked, the Invoice screen shows only the header "Invoice" |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
