# TC-4.1-05: Saving without a signal keeps what was entered and shows Try again

| Field | Value |
|---|---|
| **ID** | TC-4.1-05 |
| **Title** | Saving without a signal keeps what was entered and shows Try again |
| **User story** | #244 · 4.1 Estimate form from a Job |
| **Covers** | AC12 |
| **Priority** | Medium |
| **Pre-conditions** | Job J7 with no Estimate; the "New estimate" form open with one item added |
| **Test data** | One item from My Items |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on Airplane mode, tap **Save** | The form stays with the item; the message "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again** |
| 2 | Turn off Airplane mode, tap **Try again** | The Estimate is saved; its screen opens with **Pending** |
| 3 | Tap "‹ Job" | One Estimate on the Job, not two |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |
