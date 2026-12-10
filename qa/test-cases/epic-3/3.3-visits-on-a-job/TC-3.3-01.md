# TC-3.3-01: Add visit: the sheet, its fields and defaults; a valid Visit is saved with no message and shows on Home

| Field | Value |
|---|---|
| **ID** | TC-3.3-01 |
| **Title** | Add visit: the sheet, its fields and defaults; a valid Visit is saved with no message and shows on Home |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC3, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. An Active Job with one Visit open on the Job screen, for example `Offline test` (Customer A) |
| **Test data** | Tomorrow 11:00 AM–12:00 PM `Home check` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add visit** | The sheet "Add visit": ✕, **Cancel**, **Save**; Date, Start time, End time, Purpose; no End date field |
| 2 | Look at Date | Today's date as MM/DD/YYYY |
| 3 | Tap Start time, choose 11:00 in the picker | The phone's own time picker; the field shows "11:00 AM" (12-hour) |
| 4 | Fill the rest of the test data, tap **Save** | The sheet closes; the Visit is on the Job screen; no "Saved." message |
| 5 | Open **Home** | `Home check` is in "Visits in the next 3 days" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Failed on the iPhone (steps 2–3); Android not run |
| **Bug ID** | [BUG-014](../../../bugs/epic-3/3.3-visits-on-a-job/BUG-014.md) (#396) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** step 2: Date shows "2 Dec 2026", not "12/02/2026"; step 3: Start time shows "11:00", not "11:00 AM" (region Ukraine): BUG-014. Step 4 used 1:00 PM–2:00 PM: 11:00 AM–12:00 PM overlapped another Visit. Step 5: `Home check` was on Home only after other Visits were deleted: Home shows only the cards that fit ("2 of 3"), nearest first; that is as Story 3.8 says.
