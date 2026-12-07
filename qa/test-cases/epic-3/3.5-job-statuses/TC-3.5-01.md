# TC-3.5-01: The ⋯ menu of an Active Job has Cancel job and Back to job, and nothing marks the Job Completed

| Field | Value |
|---|---|
| **ID** | TC-3.5-01 |
| **Title** | The ⋯ menu of an Active Job has Cancel job and Back to job, and nothing marks the Job Completed |
| **User story** | 3.5 Job statuses · task #240 |
| **Covers** | AC4, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Home** |
| **Test data** | Customer `QA Customer A`; description `Repair porch steps`; two Visits: tomorrow, 9:00 AM–12:00 PM, `Remove old boards`, and the day after tomorrow, 9:00 AM–12:00 PM, `Install new boards` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Create the Job with the test data from **Add job**, tap **Save**; tap **⋯** at the top right | A bottom sheet opens: the description `Repair porch steps` at the top, **Cancel job** (white, red text and red border) and **Back to job** (outlined). After Story 3.6 also **Edit** and **Delete job** (TC-3.6-01) |
| 2 | Look for a way to mark the Job Completed in the menu | There is none: no "Complete", "Done" or "Mark as completed" |
| 3 | Tap **Back to job**; look at the Job card, the Visits and the header | The menu closes; nothing on the screen marks the Job Completed; the chip is still **Active** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
