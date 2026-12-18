# TC-6.2-06: Delete removes the expense and changes the Total; deleting the last one brings back "No expenses yet."

| Field | Value |
|---|---|
| **ID** | TC-6.2-06 |
| **Title** | Delete removes the expense and changes the Total; deleting the last one brings back "No expenses yet." |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Job `Repair garage door` with `Door springs (2)` $90.00 and `Fuel` $15.00 |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Fuel`; tap **Delete**, then **Delete** in the pop-up | The sheet closes; no message; "Fuel" is gone; **Total** $90.00 |
| 2 | Open `Door springs (2)`; delete it the same way | The Expenses part shows "No expenses yet." and **Add expense** |
| 3 | Reload the page | Still "No expenses yet." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
