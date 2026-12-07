# TC-3.6-05: Edit: a description over 100 characters shows "This is too long. Please shorten it." on Save

| Field | Value |
|---|---|
| **ID** | TC-3.6-05 |
| **Title** | Edit: a description over 100 characters shows "This is too long. Please shorten it." on Save |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Fix bathroom fan and light` is open |
| **Test data** | 101 characters: `Replace the kitchen faucet and both shutoff valves, check the drain under the sink for leaks, tidy up`; 100 characters: `Replace the kitchen faucet and the shutoff valves, check the drain under the sink for leaks, tidy up` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Edit**; paste the 101-character text in the description | All 101 characters are kept in the field (not cut off while typing) |
| 2 | Tap **Save** | The sheet stays open; "This is too long. Please shorten it." under the field |
| 3 | Replace it with the 100-character text; tap **Save** | The sheet closes; the Job card shows the whole 100-character description, wrapped |
| 4 | Tap **⋯** › **Edit**; put the cursor at the end of the description and press Return/Enter | No new line is added: the description stays one line |
| 5 | Tap **Cancel** (**Discard** if asked) | The sheet closes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
