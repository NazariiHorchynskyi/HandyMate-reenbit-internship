# TC-3.2-09: A Customer added from Choose customer stays when the New job form is closed without Save

| Field | Value |
|---|---|
| **ID** | TC-3.2-09 |
| **Title** | A Customer added from Choose customer stays when the New job form is closed without Save |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC13 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | Name `Test Stays Customer`, email `stays@example.com` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the Customer row, **New customer**, enter the test data, **Save** | The New job form with `Test Stays Customer` chosen |
| 2 | Tap ✕, then **Discard** | The form closes; no Job is created |
| 3 | Open **Customers** | `Test Stays Customer` is in the list |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
