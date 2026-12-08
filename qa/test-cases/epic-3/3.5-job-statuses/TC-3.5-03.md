# TC-3.5-03: Cancel job makes the Job Canceled with a red chip; Visits stay; no message

| Field | Value |
|---|---|
| **ID** | TC-3.5-03 |
| **Title** | Cancel job makes the Job Canceled with a red chip; Visits stay; no message |
| **User story** | 3.5 Job statuses · tasks #237, #240 |
| **Covers** | AC8, AC13, AC14; Story 3.4: AC3 (no banner) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. The Active Job `Repair porch steps` from TC-3.5-01 (Customer `QA Customer A`, two Visits) is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Write down the two Visits (dates, times, purposes) | — |
| 2 | Tap **⋯** › **Cancel job**, then **Cancel job** in the dialog | The dialog closes; you stay on the Job screen; no "Saved", toast or other message; no "This job is canceled" banner |
| 3 | Look at the Job card | The chip says **Canceled**, red text on a light-red background |
| 4 | Look at **Visits** | The same two Visits with the same dates, times and purposes; no **Add visit** |
| 5 | Tap a Visit | It opens view only: no **Save**, no **Delete visit** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
