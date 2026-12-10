# TC-4.5-01: The Estimate part of the Job: "No estimate yet." and Add estimate, then one row with the number, date, total, status and ›, which opens the Estimate with "‹ Job"

| Field | Value |
|---|---|
| **ID** | TC-4.5-01 |
| **Title** | The Estimate part of the Job: "No estimate yet." and Add estimate, then one row with the number, date, total, status and ›, which opens the Estimate with "‹ Job" |
| **User story** | #248 · 4.5 One Estimate per Job |
| **Covers** | AC1, AC2, AC3, AC5 |
| **Priority** | High |
| **Pre-conditions** | Job J1 after TC-4.1-02 (one Pending Estimate); Job J2 after TC-4.4-02 (Estimate deleted) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Job J2 | "No estimate yet." and **Add estimate** |
| 2 | Open Job J1 | One row: "Estimate E-000n", "Created MM/DD/YYYY", the total with tax, **Pending**, › on the right; no **Add estimate** |
| 3 | Tap the row | The Estimate screen with "‹ Job" |
| 4 | Tap "‹ Job" | Back on Job J1 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |
