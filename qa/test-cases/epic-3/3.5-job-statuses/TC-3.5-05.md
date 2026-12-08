# TC-3.5-05: Move to Active works at once, with no question; Visits stay and Add visit is back

| Field | Value |
|---|---|
| **ID** | TC-3.5-05 |
| **Title** | Move to Active works at once, with no question; Visits stay and Add visit is back |
| **User story** | 3.5 Job statuses · tasks #237, #240 |
| **Covers** | AC10, AC13 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Canceled Job `Repair porch steps` from TC-3.5-03 is open; its two Visits are written down |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **⋯** › **Move to Active** | The menu closes; no dialog or question; no "Saved" or other message |
| 2 | Look at the Job card | The chip says **Active**, light blue |
| 3 | Look at **Visits** | The same two Visits as written down; **Add visit** is shown again |
| 4 | Tap a Visit | It opens with **Save** and **Delete visit**; tap **Cancel** |
| 5 | Tap **⋯** | The Active menu: **Cancel job** and **Back to job** (TC-3.5-01) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
