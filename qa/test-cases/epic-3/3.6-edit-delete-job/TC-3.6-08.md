# TC-3.6-08: A Job with only Visits is deleted after "Delete this job?"; its Customer stays

| Field | Value |
|---|---|
| **ID** | TC-3.6-08 |
| **Title** | A Job with only Visits is deleted after "Delete this job?"; its Customer stays |
| **User story** | 3.6 Edit or delete a Job |
| **Covers** | AC12, AC13, AC14 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Home** |
| **Test data** | On the New Job form, **New customer** `QA Customer D`, email `qa+custd@[domain]`; description `Fix fence gate`; one Visit tomorrow, 3:00 PM–4:00 PM, `Rehang gate` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add job**; in **Customer** tap **New customer**, save `QA Customer D`; fill in the rest, tap **Save** | The Job screen opens. Copy the page address |
| 2 | Tap **⋯** › **Delete job** | A dialog: "Delete this job?" (nothing more), with **Keep job** (filled blue) and **Delete job** (white, red text and red border) |
| 3 | Tap **Keep job** | The dialog closes; the Job is unchanged |
| 4 | Tap **⋯** › **Delete job**, then **Delete job** in the dialog | **Jobs** opens; no "Deleted" or other message |
| 5 | Look in the **Active**, **Completed** and **Canceled** tabs; open **Home** | `Fix fence gate` is in none of them; its Visit isn't on Home |
| 6 | Open **Customers** | `QA Customer D` is in the list |
| 7 | Open the copied address | "This job no longer exists." with **Back to jobs** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
