# TC-3.6-07: "Discard changes?" asks before changes are lost; without changes the sheet closes at once

| Field | Value |
|---|---|
| **ID** | TC-3.6-07 |
| **Title** | "Discard changes?" asks before changes are lost; without changes the sheet closes at once |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC9 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Fix bathroom fan and light` is open |
| **Test data** | Description `Fix bathroom fan only` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Edit**; change nothing; tap **Cancel** | The sheet closes at once, with no question |
| 2 | Tap **⋯** › **Edit**; change nothing; tap **✕** | The sheet closes at once |
| 3 | Tap **⋯** › **Edit**; change the description to the test data; tap **✕** | "Discard changes?" with **Keep editing** and **Discard** |
| 4 | Tap **Keep editing** | The sheet stays open with `Fix bathroom fan only` |
| 5 | Tap **Cancel**, then **Discard** | The sheet closes; the Job card still shows `Fix bathroom fan and light` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
