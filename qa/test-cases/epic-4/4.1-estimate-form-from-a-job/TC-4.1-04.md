# TC-4.1-04: Cancel and "‹ Job" close at once with no changes and ask "Discard changes?" with changes

| Field | Value |
|---|---|
| **ID** | TC-4.1-04 |
| **Title** | Cancel and "‹ Job" close at once with no changes and ask "Discard changes?" with changes |
| **User story** | #244 · 4.1 Estimate form from a Job |
| **Covers** | AC11 |
| **Priority** | Medium |
| **Pre-conditions** | Job J1 with no Estimate yet (before TC-4.1-02) |
| **Test data** | One item from My Items |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | **Add estimate**, then **Cancel** at once | The form closes with no question; the Job shows "No estimate yet." |
| 2 | **Add estimate**, then "‹ Job" at once | The same: closes with no question |
| 3 | **Add estimate**, add one item, tap **Cancel** | "Discard changes?" and "Your changes will be lost." with **Keep editing** (blue) and **Discard** (white, red text and border), as in My Items |
| 4 | Tap **Keep editing** | Back on the form; the item is still there |
| 5 | Tap "‹ Job", then **Discard** | The form closes; the Job shows "No estimate yet."; nothing was saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-09 |

**Run note:** run on J2.
