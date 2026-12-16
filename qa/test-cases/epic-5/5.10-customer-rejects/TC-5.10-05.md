# TC-5.10-05: The Job's Invoice part shows Rejected; the Job stays Active

| Field | Value |
|---|---|
| **ID** | TC-5.10-05 |
| **Title** | The Job's Invoice part shows Rejected; the Job stays Active |
| **User story** | #[ ] · 5.10 Customer rejects the Invoice |
| **Covers** | AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Fix bathroom fan` is Rejected (TC-5.10-03) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Fix bathroom fan` | The Job is **Active**; the Invoice row: "Invoice I-NNNN", $187.36 and the **Rejected** label |
| 2 | Open More › **Estimates & Invoices** › **Invoices** | The `Fix bathroom fan` card shows **Rejected** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: **Reject** on the Customer's Invoice page shows "Coming soon"; Story 5.10 isn't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
