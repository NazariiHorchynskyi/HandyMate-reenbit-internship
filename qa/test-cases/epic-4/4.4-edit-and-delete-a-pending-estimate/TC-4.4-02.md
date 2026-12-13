# TC-4.4-02: Delete asks "Delete this estimate?" with Keep estimate first; Delete takes you back to the Job with "No estimate yet.", and the old link shows "This link has expired."

| Field | Value |
|---|---|
| **ID** | TC-4.4-02 |
| **Title** | Delete asks "Delete this estimate?" with Keep estimate first; Delete takes you back to the Job with "No estimate yet.", and the old link shows "This link has expired." |
| **User story** | #247 · 4.4 Edit and delete a Pending Estimate |
| **Covers** | AC4, AC5, AC6 |
| **Priority** | High |
| **Pre-conditions** | Job J2 has a Pending Estimate with a link (TC-4.3-02); the link copied; write down its number E-000x |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Estimate, **Edit**, **Delete** | "Delete this estimate?" with **Keep estimate** first (filled blue) and **Delete** below (white, red text and border) |
| 2 | Tap **Keep estimate** | The pop-up closes; nothing is deleted |
| 3 | **Delete**, then **Delete** | Back on the Job: "No estimate yet." and **Add estimate** |
| 4 | Open the copied link in a private tab | Only "This link has expired." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |
