# TC-3.6-04: Edit refuses an empty or spaces-only description and saves nothing

| Field | Value |
|---|---|
| **ID** | TC-3.6-04 |
| **Title** | Edit refuses an empty or spaces-only description and saves nothing |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Fix bathroom fan and light` from TC-3.6-03 is open |
| **Test data** | Description: empty; then three spaces |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Edit**; clear the description; tap **Save** | The sheet stays open; "Add a job description." under the field, which is marked red; the cursor is in the field |
| 2 | Type three spaces; tap **Save** | The same error; the sheet stays open |
| 3 | Tap **Cancel**, then **Discard** | The sheet closes; the Job card still shows `Fix bathroom fan and light` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
