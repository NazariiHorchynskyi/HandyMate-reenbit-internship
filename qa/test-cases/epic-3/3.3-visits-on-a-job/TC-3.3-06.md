# TC-3.3-06: Changes in the Visit sheet ask "Discard changes?"; an overlapping time shows a warning and still saves

| Field | Value |
|---|---|
| **ID** | TC-3.3-06 |
| **Title** | Changes in the Visit sheet ask "Discard changes?"; an overlapping time shows a warning and still saves |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC11, AC13 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. A Visit tomorrow 9:00 AM–10:00 AM on one Job; another Active Job open |
| **Test data** | Tomorrow 9:30 AM–10:30 AM `Overlap` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add visit**, change nothing, tap ✕ | The sheet closes at once |
| 2 | Tap **Add visit**, type a purpose, tap ✕ | "Discard changes?" with **Keep editing** and **Discard** |
| 3 | **Keep editing**, then **Cancel**, then **Discard** | "Discard changes?" again; then the sheet closes and nothing is added |
| 4 | **Add visit** with the test data | Under the time fields: "You have another visit 9:00 AM–10:00 AM that day." |
| 5 | Tap **Save** | Saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** the overlap was on 12/03 with `First` (9:00 AM–10:00 AM) and `Check review` (10:00 AM–12:00 PM).
