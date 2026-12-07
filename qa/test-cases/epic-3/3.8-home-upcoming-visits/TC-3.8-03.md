# TC-3.8-03: A Home card shows the day and time on the left, the purpose, "customer · address" and the job on the right; no arrow; past midnight has no mark

| Field | Value |
|---|---|
| **ID** | TC-3.8-03 |
| **Title** | A Home card shows the day and time on the left, the purpose, "customer · address" and the job on the right; no arrow; past midnight has no mark |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC12, AC13 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Visits today, tomorrow, the day after tomorrow and one 10:00 PM–1:00 AM |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the cards | Left: "Today", "Tomorrow" or the weekday and date (for example "Fri, Dec 4") in blue and the time "8:00 AM–12:00 PM"; a thin vertical line; right: the purpose, "customer name · address", the job name; no › |
| 2 | Look at a card with a long purpose or address | They wrap onto more lines; the job name stays on one line, a longer one cut with "…" |
| 3 | Look at the 10:00 PM–1:00 AM card | "10:00 PM–1:00 AM" with no next-day mark |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** to see more cards, `Offline test` was canceled for a moment (then **Move to Active**): Home showed "3 of 3" with Tomorrow 9:30 AM, Tomorrow "10:00 PM–1:00 AM" with no mark, and "Fri, Dec 4"; its Visits came back after Move to Active.
