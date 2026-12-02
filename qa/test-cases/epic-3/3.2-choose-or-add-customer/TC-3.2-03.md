# TC-3.2-03: Tapping a Customer chooses it; "‹ New job" goes back with nothing changed

| Field | Value |
|---|---|
| **ID** | TC-3.2-03 |
| **Title** | Tapping a Customer chooses it; "‹ New job" goes back with nothing changed |
| **User story** | #[ ] · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC3, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | Customers A and C |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the Customer row, then **Customer A** | The New job form shows Customer A chosen, with the Address of Customer A |
| 2 | Tap the Customer row again, then "‹ New job" | The New job form: Customer A is still chosen, nothing changed |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
