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
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** |  |
