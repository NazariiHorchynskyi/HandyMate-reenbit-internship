# TC-4.14-06: Save is active only when a Job is chosen and there is at least one Line item

| Field | Value |
|---|---|
| **ID** | TC-4.14-06 |
| **Title** | Save is active only when a Job is chosen and there is at least one Line item |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. More › **Estimates & Invoices** is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add estimate** | **Save** is inactive |
| 2 | Choose the job `Trim hedges` | **Save** is still inactive (no items) |
| 3 | Tap **Choose items**, tick `AC repair`, tap **Save** | **Save** is active |
| 4 | Tap ✕ on the `AC repair` row | The row is removed; **Save** is inactive |
| 5 | Tap **‹ Estimates**, then **Discard** | The Estimates list; no new Estimate |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
