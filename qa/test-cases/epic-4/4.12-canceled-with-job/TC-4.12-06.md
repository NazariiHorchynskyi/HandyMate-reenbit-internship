# TC-4.12-06: Delete job deletes its Pending Estimate; the link shows "This link has expired."

| Field | Value |
|---|---|
| **ID** | TC-4.12-06 |
| **Title** | Delete job deletes its Pending Estimate; the link shows "This link has expired." |
| **User story** | 4.12 Estimate canceled with its Job |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Job `Patch drywall` with its Pending Estimate and the copied link; its number E-NNNN written down |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `Patch drywall`; tap **⋯** › **Delete job** | The dialog "Delete this job?" with "Its pending documents will be deleted too." |
| 2 | Confirm with **Delete job** | The Job is deleted; `Patch drywall` isn't in the Jobs list |
| 3 | Open More › **Estimates & Invoices** | No `Patch drywall` card; the count line is one less than before |
| 4 | Open the link in a private tab | Only "This link has expired." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
