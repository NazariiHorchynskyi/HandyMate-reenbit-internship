# TC-3.8-02: Home lists the Visits of Active Jobs today, tomorrow and the day after, nearest first, with "N of M"; ended Visits and Canceled Jobs aren't shown

| Field | Value |
|---|---|
| **ID** | TC-3.8-02 |
| **Title** | Home lists the Visits of Active Jobs today, tomorrow and the day after, nearest first, with "N of M"; ended Visits and Canceled Jobs aren't shown |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC6, AC7, AC8, AC10, AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Visits of Active Jobs today (one already ended, one later today), tomorrow and the day after; a Visit of a Canceled Job tomorrow |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Home** | Heading "Visits in the next 3 days" with "N of M" next to it; cards nearest first |
| 2 | Look for today's Visit that already ended | Not shown |
| 3 | Look for the Visit of the Canceled Job | Not shown |
| 4 | Compare "N of M" with the Visits of Active Jobs in the next 3 days | M is all of them, N is the cards on the screen |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** "2 of 8": the 8 Visits of Active Jobs in the next 3 days; `Ended today` (today 8:00 AM–9:00 AM) and `Check review` of the Canceled Job `Faucet test` were not counted or shown.
