# TC-3.5-07: Canceling a Job changed on the other phone asks to reload

| Field | Value |
|---|---|
| **ID** | TC-3.5-07 |
| **Title** | Canceling a Job changed on the other phone asks to reload |
| **User story** | 3.5 Job statuses · task #240 |
| **Covers** | AC12 |
| **Priority** | Medium |
| **Pre-conditions** | `qa+j1@[domain]` signed in on both phones. The Active Job `Repair porch steps` is open on both |
| **Test data** | New Visit on phone 2: the third day from today, 9:00 AM–10:00 AM, `Final check` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Phone 2: tap **Add visit**, add the test Visit, tap **Save** | The Job has three Visits on phone 2 |
| 2 | Phone 1, without reloading: tap **⋯** › **Cancel job**, then **Cancel job** in the dialog | A yellow banner above the Job card: "This was changed on another device. Reload to see the latest." with **Reload**; the chip is still **Active** |
| 3 | Phone 1: tap **Reload** | The banner goes; the Job shows three Visits, `Final check` among them; the chip is **Active** |
| 4 | Phone 1: tap **⋯** › **Cancel job**, then **Cancel job** in the dialog | The chip says **Canceled** |
| 5 | Phone 1 (clean-up): tap **⋯** › **Move to Active** | The chip says **Active** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
