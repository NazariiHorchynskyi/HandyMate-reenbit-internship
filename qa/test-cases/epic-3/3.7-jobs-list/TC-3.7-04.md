# TC-3.7-04: Active Jobs are grouped Today, Tomorrow, Later this week, Next week, Upcoming by their next Visit, nearest first

| Field | Value |
|---|---|
| **ID** | TC-3.7-04 |
| **Title** | Active Jobs are grouped Today, Tomorrow, Later this week, Next week, Upcoming by their next Visit, nearest first |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+jl1@[domain]` with the Jobs from the README. D is a Wednesday. On **Jobs** › **Active** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the group headings from top to bottom | **Today**, **Tomorrow**, **Later this week**, **Next week**, **Upcoming**, in this order |
| 2 | Look under **Today** and **Tomorrow** | Today: `Fix leaking tap`. Tomorrow: `Mow the lawn` |
| 3 | Look under **Later this week** | `Paint the porch` with D+3 (Saturday) and `First coat`, its next Visit, not D+4. `Patch drywall` isn't there (it is Canceled) |
| 4 | Look under **Next week** | `Install ceiling fan` (D+5, Monday) first, then `Replace water heater` (D+11, Sunday): the week runs Monday to Sunday |
| 5 | Look under **Upcoming** | `Service the AC unit` (D+12, the Monday after next week) first, then `Repair fence` (D+30) |
| 6 | Look for filter or sort controls | None |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
