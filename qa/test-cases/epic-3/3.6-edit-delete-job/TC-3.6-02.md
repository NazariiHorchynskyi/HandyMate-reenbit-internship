# TC-3.6-02: Back to job, a tap outside and a swipe down close the menu and change nothing

| Field | Value |
|---|---|
| **ID** | TC-3.6-02 |
| **Title** | Back to job, a tap outside and a swipe down close the menu and change nothing |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Fix bathroom fan` from TC-3.6-01 is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯**; tap **Back to job** | The menu closes; the Job is unchanged |
| 2 | Tap **⋯**; tap the dimmed screen above the menu | The menu closes; nothing changes |
| 3 | Tap **⋯**; swipe the menu down | The menu closes; nothing changes; the chip is still **Active** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
