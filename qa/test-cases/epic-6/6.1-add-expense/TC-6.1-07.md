# TC-6.1-07: Cancel or ✕ after typing asks "Discard changes?"; with nothing typed the sheet just closes

| Field | Value |
|---|---|
| **ID** | TC-6.1-07 |
| **Title** | Cancel or ✕ after typing asks "Discard changes?"; with nothing typed the sheet just closes |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC11 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Replace thermostat` with `Copper fittings` and `Fuel` (TC-6.1-02) |
| **Test data** | Expense name `Tape` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add expense**; type the name; tap **Cancel** | A pop-up "Discard changes?" with "Your changes will be lost.", **Keep editing** (blue, first) and **Discard** (white, red text and border) |
| 2 | Tap **Keep editing** | The pop-up closes; `Tape` is still in the field |
| 3 | Tap ✕, then **Discard** | The sheet closes; no new expense; **Total** $40.50 |
| 4 | Tap **Add expense**; tap **Cancel** without typing | The sheet closes at once, with no question |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
