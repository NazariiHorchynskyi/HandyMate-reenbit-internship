# TC-3.6-10: Saving over a change made on the other phone asks to reload

| Field | Value |
|---|---|
| **ID** | TC-3.6-10 |
| **Title** | Saving over a change made on the other phone asks to reload |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC16 |
| **Priority** | Medium |
| **Pre-conditions** | `qa+j1@[domain]` signed in on both phones. The Active Job `Fix bathroom fan, light and switch` is open on both |
| **Test data** | Phone 2: description `Fix bathroom fan (phone 2)`. Phone 1: description `Fix bathroom fan (phone 1)` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Phone 2: tap **⋯** › **Edit**, change the description to its test data, tap **Save** | The Job card on phone 2 shows `Fix bathroom fan (phone 2)` |
| 2 | Phone 1, without reloading: tap **⋯** › **Edit**, change the description to its test data, tap **Save** | Not saved; "This was changed on another device. Reload to see the latest." with **Reload** |
| 3 | Phone 1: tap **Reload** | The Job card shows `Fix bathroom fan (phone 2)` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
