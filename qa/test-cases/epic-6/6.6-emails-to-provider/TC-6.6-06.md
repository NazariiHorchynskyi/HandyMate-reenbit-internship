# TC-6.6-06: The link of a deleted Job shows "This job no longer exists."

| Field | Value |
|---|---|
| **ID** | TC-6.6-06 |
| **Title** | The link of a deleted Job shows "This job no longer exists." |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC5, AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Fix leaking tap` with the Rejected Estimate and its email (TC-6.6-02) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Estimate; tap **Revise**, then **Save** | The Estimate is Pending again |
| 2 | Tap **…** › **Delete job**, then **Delete job** in the pop-up | The Job is deleted; no new email comes to Provider A |
| 3 | Tap **Open the job in HandyMate** in the email of TC-6.6-02 | "This job no longer exists." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
