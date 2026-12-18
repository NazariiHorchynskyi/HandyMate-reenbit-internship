# TC-6.2-05: Delete asks "Delete this expense?"; Keep expense keeps the sheet open and changes nothing

| Field | Value |
|---|---|
| **ID** | TC-6.2-05 |
| **Title** | Delete asks "Delete this expense?"; Keep expense keeps the sheet open and changes nothing |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC5, AC6 |
| **Priority** | High |
| **Pre-conditions** | Job `Repair garage door` is open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Fuel`; tap **Delete** | A pop-up "Delete this expense?" with "It will be removed from this job."; **Keep expense** (blue, first, in focus) and **Delete** (white, red text and border) |
| 2 | Tap **Keep expense** | The pop-up closes; the Edit expense sheet is still open with `Fuel` and $15.00 |
| 3 | Tap ✕ | "Fuel $15.00" is still in the list |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
