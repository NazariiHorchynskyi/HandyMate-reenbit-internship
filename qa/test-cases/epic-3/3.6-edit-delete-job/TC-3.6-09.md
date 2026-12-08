# TC-3.6-09: Without a connection, Save keeps what was typed, and Try again saves it

| Field | Value |
|---|---|
| **ID** | TC-3.6-09 |
| **Title** | Without a connection, Save keeps what was typed, and Try again saves it |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC15 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Fix bathroom fan and light` is open and fully loaded |
| **Test data** | Description `Fix bathroom fan, light and switch` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Edit**; change the description to the test data | — |
| 2 | Turn on airplane mode; tap **Save** | The sheet stays open with the typed text; "Couldn't save. Check your signal and try again. Nothing you typed is lost." with **Try again** |
| 3 | Turn off airplane mode, wait for the signal, tap **Try again** | The sheet closes; the Job card shows `Fix bathroom fan, light and switch` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
