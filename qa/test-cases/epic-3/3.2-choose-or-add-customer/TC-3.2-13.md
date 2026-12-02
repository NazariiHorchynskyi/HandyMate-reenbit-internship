# TC-3.2-13: Choose customer without a signal shows "Couldn't load." with Try again

| Field | Value |
|---|---|
| **ID** | TC-3.2-13 |
| **Title** | Choose customer without a signal shows "Couldn't load." with Try again |
| **User story** | #[ ] · 3.2 Choose or add a Customer for a Job |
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
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
