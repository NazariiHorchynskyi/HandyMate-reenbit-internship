# TC-5.4-05: A Paid Invoice has no buttons; the Job is Completed and can't be canceled

| Field | Value |
|---|---|
| **ID** | TC-5.4-05 |
| **Title** | A Paid Invoice has no buttons; the Job is Completed and can't be canceled |
| **User story** | #257 · 5.4 Paid Invoice locked; Invoice canceled with its Job and back to Active |
| **Covers** | AC1, AC3 |
| **Priority** | High |
| **Pre-conditions** | TC-5.4-04 done: the Invoice of `Replace garbage disposal` is Paid |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the Invoice screen | **Paid**; no **Edit** in the header; no **Paid in cash**, **Generate link** or **Copy link**; no other button |
| 2 | Go back to the Job | The Job is **Completed** with "Paid MM/DD/YYYY"; no **…** button, so no **Cancel job** or **Delete job** |
| 3 | Open Jobs | The Job is on the **Completed** tab |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
