# TC-3.3-02: Visits are ordered by date, then start time; the card shows the date and time in bold, never "Today", the purpose in grey; past midnight has no mark; with 5 Visits Add visit is hidden

| Field | Value |
|---|---|
| **ID** | TC-3.3-02 |
| **Title** | Visits are ordered by date, then start time; the card shows the date and time in bold, never "Today", the purpose in grey; past midnight has no mark; with 5 Visits Add visit is hidden |
| **User story** | #207 · 3.3 Visits on a Job |
| **Covers** | AC1, AC2, AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. An Active Job with one Visit open on the Job screen, for example `Offline test` (Customer A) (with `Home check` from TC-3.3-01: 2 Visits) |
| **Test data** | Today 10:00 PM–11:00 PM `Today visit` · tomorrow 9:00 AM–10:00 AM `First` · tomorrow 10:00 PM–1:00 AM `Night visit` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add `Today visit` | The card: today's date as MM/DD/YYYY (not "Today") and "10:00 PM–11:00 PM" in bold, the purpose in grey, ›; it is first in the list |
| 2 | Add `First` | Tomorrow 9:00 AM is before tomorrow 11:00 AM `Home check` |
| 3 | Add `Night visit` | Saved with no error; "MM/DD/YYYY, 10:00 PM–1:00 AM" with no next-day mark; last in the list; the Job now has 5 Visits |
| 4 | Look under the list | **Add visit** isn't shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run on `Offline test`, which had 2 Visits (12/03 6:00 PM and `Home check`).
