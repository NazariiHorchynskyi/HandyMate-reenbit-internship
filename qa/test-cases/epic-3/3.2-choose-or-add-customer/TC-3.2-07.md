# TC-3.2-07: A new Customer is saved to Customers and chosen on the New job form, with no "Saved." message

| Field | Value |
|---|---|
| **ID** | TC-3.2-07 |
| **Title** | A new Customer is saved to Customers and chosen on the New job form, with no "Saved." message |
| **User story** | #[ ] · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, then the Customer row |
| **Test data** | Name `Test Choose Customer`, email `choose@example.com` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **New customer**, enter the name and email, tap **Save** | The New job form opens with `Test Choose Customer` chosen; no "Saved." message |
| 2 | Close the New job form (✕, **Discard**), open **Customers** | `Test Choose Customer` is in the list |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
