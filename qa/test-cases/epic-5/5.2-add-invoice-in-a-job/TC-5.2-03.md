# TC-5.2-03: No Add invoice on a Job whose Estimate is Pending or Rejected, or on a Canceled Job

| Field | Value |
|---|---|
| **ID** | TC-5.2-03 |
| **Title** | No Add invoice on a Job whose Estimate is Pending or Rejected, or on a Canceled Job |
| **User story** | #255 · 5.2 Add an invoice in a Job without an Estimate |
| **Covers** | AC1, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Jobs `Patch drywall` (Pending Estimate), `Replace door lock` (Rejected Estimate) and `Paint fence gate` (Canceled) (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Patch drywall` | Estimate row **Pending**; Invoice part "No invoice yet." with no **Add invoice** |
| 2 | Open `Replace door lock` | Estimate row **Rejected**; Invoice part "No invoice yet." with no **Add invoice** |
| 3 | Open `Paint fence gate` | **Canceled**; no **Add estimate** and no **Add invoice** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
