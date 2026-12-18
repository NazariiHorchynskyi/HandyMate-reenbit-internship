# TC-6.2-04: Cancel after a change asks "Discard changes?"; with no change the sheet just closes

| Field | Value |
|---|---|
| **ID** | TC-6.2-04 |
| **Title** | Cancel after a change asks "Discard changes?"; with no change the sheet just closes |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Repair garage door` is open |
| **Test data** | Amount `20` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Fuel`; change the amount to `20`; tap **Cancel** | "Discard changes?" with "Your changes will be lost.", **Keep editing** (blue, first) and **Discard** (white, red text and border) |
| 2 | Tap **Keep editing** | The pop-up closes; the field still shows $20.00 |
| 3 | Tap **Cancel**, then **Discard** | The sheet closes; the row still reads "Fuel $15.00" |
| 4 | Open `Fuel`; tap **Cancel** without changing anything | The sheet closes at once, with no question |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
