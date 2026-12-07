# TC-3.3-05: Edit visit opens filled in and saves changes; Delete visit shows only with more than one Visit and asks "Delete this visit?"

| Field | Value |
|---|---|
| **ID** | TC-3.3-05 |
| **Title** | Edit visit opens filled in and saves changes; Delete visit shows only with more than one Visit and asks "Delete this visit?" |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC8, AC9, AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. An Active Job with 2 Visits dated today or later |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap a Visit dated tomorrow | "Edit visit" with its date, start, end and purpose filled in; **Delete visit** (white, red text and border) above **Save** |
| 2 | Change the purpose to `Edited`, **Save** | The card shows `Edited`; no message |
| 3 | Open it again, tap **Delete visit** | "Delete this visit?" with **Keep visit** (blue) and **Delete** (white, red text and border) |
| 4 | Tap **Keep visit** | Nothing changes |
| 5 | **Delete visit** again, then **Delete** | The Visit is gone; no message; 1 Visit left |
| 6 | Open the last Visit | No **Delete visit** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run on `Kitchen faucet.` with its Visits `Check the leak` (from TC-3.3-03) and `Test view`.
