# TC-3.2-10: Closing the Customer form without saving goes back to Choose customer and creates nothing

| Field | Value |
|---|---|
| **ID** | TC-3.2-10 |
| **Title** | Closing the Customer form without saving goes back to Choose customer and creates nothing |
| **User story** | #[ ] · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC14 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, then the Customer row |
| **Test data** | Name `Test Not Saved`, email `notsaved@example.com` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **New customer**, enter the test data, close the form without saving (✕, **Discard** if asked) | Back on Choose customer |
| 2 | Search `Test Not Saved` | No one called 'Test Not Saved': nothing was created |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
