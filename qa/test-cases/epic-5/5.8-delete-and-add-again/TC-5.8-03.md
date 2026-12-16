# TC-5.8-03: Delete from the Job returns to the Job with "No invoice yet."

| Field | Value |
|---|---|
| **ID** | TC-5.8-03 |
| **Title** | Delete from the Job returns to the Job with "No invoice yet." |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice screen of `Fix ceiling leak` is open from the Job; note its I-NNNN |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Edit**, **Delete**, then **Delete** in the pop-up | The Job screen of `Fix ceiling leak`; no toast |
| 2 | Look at the Invoice part | "No invoice yet." and **Add invoice** |
| 3 | Look at the Estimate part | "No estimate yet." and **Add estimate** (Story 3.4) |
| 4 | Open More › **Estimates & Invoices** › **Invoices** | No card with the deleted I-NNNN |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
