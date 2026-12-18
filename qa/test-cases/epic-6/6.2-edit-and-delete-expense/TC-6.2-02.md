# TC-6.2-02: Save changes the row and the Total at once, with no message

| Field | Value |
|---|---|
| **ID** | TC-6.2-02 |
| **Title** | Save changes the row and the Total at once, with no message |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Job `Repair garage door` is open |
| **Test data** | Expense name `Door springs (2)`, Amount `90` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Door spring`; change the name and the amount; tap **Save** | The sheet closes; no message; the row reads "Door springs (2) $90.00" in the same place; **Total** $105.00 |
| 2 | Reload the page | The same row and **Total** $105.00 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
