# TC-6.1-03: Save with wrong fields shows the errors in place of the hints; they update while typing; nothing is saved

| Field | Value |
|---|---|
| **ID** | TC-6.1-03 |
| **Title** | Save with wrong fields shows the errors in place of the hints; they update while typing; nothing is saved |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC8, AC9 |
| **Priority** | High |
| **Pre-conditions** | Job `Replace thermostat` with `Copper fittings` and `Fuel` (TC-6.1-02); the New expense sheet is open |
| **Test data** | Expense name of three spaces; Amount `0` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Save** with both fields empty | Under Expense name: a red ⓘ and "Add an expense name."; under Amount: "Enter an amount more than $0."; both in place of the grey hints, in regular red text; both fields have a red border; the sheet stays open; **Save** stays active |
| 2 | Type three spaces in Expense name and `0` in Amount; tap **Save** | The same two errors; nothing is saved |
| 3 | Type `Tape` in Expense name | The Expense name error and its red border go away while typing; the Amount error stays |
| 4 | Type `3` in Amount | The Amount error and its red border go away |
| 5 | Tap ✕, then **Discard** | The sheet closes; the Expenses card still has 2 rows and **Total** $40.50 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
