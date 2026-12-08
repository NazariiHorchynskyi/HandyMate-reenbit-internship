# TC-3.2-13: Choose customer without a signal shows "Couldn't load." with Try again

| Field | Value |
|---|---|
| **ID** | TC-3.2-13 |
| **Title** | Choose customer without a signal shows "Couldn't load." with Try again |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode, tap the Customer row | "Couldn't load. Check your signal and try again." with **Try again** |
| 2 | Turn airplane mode off, tap **Try again** | The list of Customers is shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
