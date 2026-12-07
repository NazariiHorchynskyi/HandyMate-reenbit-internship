# TC-3.3-03: The Visit form checks: each empty field, an end equal to the start, a purpose over 100 characters; spaces are trimmed; an end before the start is the next day

| Field | Value |
|---|---|
| **ID** | TC-3.3-03 |
| **Title** | The Visit form checks: each empty field, an end equal to the start, a purpose over 100 characters; spaces are trimmed; an end before the start is the next day |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC3, AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. An Active Job with fewer than 5 Visits |
| **Test data** | `  Check the leak  ` (2 spaces before and after) · a 101-character text |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add visit**, clear the date, tap **Save** | Under each empty field: "Choose a date." / "Choose a start time." / "Choose an end time." / "Add a purpose."; nothing is saved |
| 2 | Fill tomorrow 9:00 AM–9:00 AM and a purpose, **Save** | "End time must be after the start." |
| 3 | Paste the 101-character text into Purpose, set the end to 10:00 AM, **Save** | All 101 characters were there; "This is too long. Please shorten it." under Purpose |
| 4 | Change Purpose to the text with spaces, the end to 8:00 AM, **Save** | Saved: `Check the leak` without the spaces, 9:00 AM–8:00 AM (ends the next day) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run on the Job `Kitchen faucet.` (Customer C). After **Save** on the empty form the first field with an error gets the focus (EXPERIENCE.md: "The first error gets focus"); on the iPhone this opens the time wheel, and tapping outside it fills the current time (18:13). The phone does this, not the app.
