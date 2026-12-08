# TC-3.2-05: A search with no match offers "Add 'Zed' as a new customer", which opens the form with the Name filled in

| Field | Value |
|---|---|
| **ID** | TC-3.2-05 |
| **Title** | A search with no match offers "Add 'Zed' as a new customer", which opens the form with the Name filled in |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, then the Customer row. No Customer has `Zed` in the name or phone (not `Lin`: it matches "Caroline") |
| **Test data** | `Zed` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `Zed` in the search | The field keeps `Zed`; in the center "No one called 'Zed'." and under it the button "Add 'Zed' as a new customer", without a "+"; **New customer** at the bottom |
| 2 | Tap "Add 'Zed' as a new customer" | The Customer form opens with Name `Zed` |
| 3 | Change the Name to `Zed Test` | The Name can be changed |
| 4 | Close the form without saving | Back on Choose customer |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** first run with `Lin` found Customer C ("Caro**lin**e"), so the test data was changed to `Zed`.
