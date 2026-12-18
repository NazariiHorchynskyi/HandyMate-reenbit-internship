# TC-6.2-07: Expenses of a Completed and a Canceled Job can be edited and deleted

| Field | Value |
|---|---|
| **ID** | TC-6.2-07 |
| **Title** | Expenses of a Completed and a Canceled Job can be edited and deleted |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Clean AC filters` (Completed) with `Filters` $30.00; Job `Check water heater` (Canceled) with `Fuel` $15.00 ([TC-6.1-08](../6.1-add-expense/TC-6.1-08.md)) |
| **Test data** | Amount `35` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Clean AC filters`; open `Filters`; change the amount to `35`; tap **Save** | "Filters $35.00"; **Total** $35.00 |
| 2 | Open `Filters`; tap **Delete**, then **Delete** | "No expenses yet." |
| 3 | Open `Check water heater`; edit `Fuel` to `20`, then delete it | Both work; at the end "No expenses yet." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
