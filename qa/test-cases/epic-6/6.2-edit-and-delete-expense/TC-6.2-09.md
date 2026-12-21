# TC-6.2-09: Save in Edit expense with no signal shows the red banner with Try again and keeps the change

| Field | Value |
|---|---|
| **ID** | TC-6.2-09 |
| **Title** | Save in Edit expense with no signal shows the red banner with Try again and keeps the change |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC2, AC3 |
| **Priority** | Low |
| **Pre-conditions** | Job `Repair garage door` with at least one expense, after TC-6.2-06 |
| **Test data** | Amount `50` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the first expense row; change Amount to `50`; turn on airplane mode; tap **Save** | A red banner at the top of the sheet: a red ⓘ, "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** inside it; $50.00 stays in the field, as on New expense (TC-6.1-09) |
| 2 | Turn off airplane mode; tap **Try again** | The sheet closes; the row shows $50.00 and the Total changes with it; nothing is saved twice |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
