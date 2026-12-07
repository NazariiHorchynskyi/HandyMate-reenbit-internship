# TC-3.5-04: The ⋯ menu of a Canceled Job has only Move to Active and Back to job

| Field | Value |
|---|---|
| **ID** | TC-3.5-04 |
| **Title** | The ⋯ menu of a Canceled Job has only Move to Active and Back to job |
| **User story** | 3.5 Job statuses · task #240 |
| **Covers** | AC9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Canceled Job `Repair porch steps` from TC-3.5-03 is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** at the top right | A bottom sheet opens: the description at the top, **Move to Active** (filled blue) and **Back to job** (outlined); no **Edit**, **Delete job** or **Cancel job** |
| 2 | Tap **Back to job** | The menu closes; the Job is still **Canceled** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
