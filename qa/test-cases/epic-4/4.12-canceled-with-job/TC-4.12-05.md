# TC-4.12-05: After Move to Active an Estimate that was Approved is Pending: the earlier approval no longer counts

| Field | Value |
|---|---|
| **ID** | TC-4.12-05 |
| **Title** | After Move to Active an Estimate that was Approved is Pending: the earlier approval no longer counts |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Clean gutters`, canceled in TC-4.12-03 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Clean gutters`; tap **⋯** › **Move to Active** | The Job is **Active**; the Estimate row shows **Pending**, not Approved |
| 2 | Tap the Estimate row | The **Pending** label; no "Approved on MM/DD/YYYY" row |
| 3 | Open More › **Estimates & Invoices** | The `Clean gutters` card shows **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
