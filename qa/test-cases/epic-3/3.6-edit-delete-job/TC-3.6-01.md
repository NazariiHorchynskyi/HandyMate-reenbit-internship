# TC-3.6-01: The ⋯ menu of an Active Job with no documents shows the description, Edit, Delete job, Cancel job and Back to job

| Field | Value |
|---|---|
| **ID** | TC-3.6-01 |
| **Title** | The ⋯ menu of an Active Job with no documents shows the description, Edit, Delete job, Cancel job and Back to job |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC1, AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Home** |
| **Test data** | Customer `QA Customer A`; description `Fix bathroom fan`; one Visit tomorrow, 10:00 AM–11:00 AM, `Replace fan motor` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Create the Job with the test data from **Add job**, tap **Save** | The Job screen opens; the Job has no Estimate, Invoice or Expenses |
| 2 | Tap **⋯** at the top right | A bottom sheet opens with `Fix bathroom fan` at the top and, from top to bottom: **Edit** (filled blue), **Delete job** (white, red text and red border), **Cancel job** (white, red text and red border), **Back to job** (outlined) |
| 3 | Tap **Back to job** | The menu closes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
