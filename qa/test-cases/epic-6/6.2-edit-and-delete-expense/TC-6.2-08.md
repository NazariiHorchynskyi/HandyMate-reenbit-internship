# TC-6.2-08: Deleting a Job deletes its expenses with it

| Field | Value |
|---|---|
| **ID** | TC-6.2-08 |
| **Title** | Deleting a Job deletes its expenses with it |
| **User story** | #259 · 6.2 Edit and delete an expense |
| **Covers** | AC9 |
| **Priority** | Low |
| **Pre-conditions** | Job `Paint fence` (Active, no Estimate, no Invoice) with `Paint` $60.00 |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Copy the Job's address from the address bar; tap **…** › **Delete job** | The pop-up reads "Delete this job? Its expenses will be deleted too." with **Keep job** and **Delete job** |
| 2 | Tap **Delete job** | The Job is gone from the Jobs list |
| 3 | Paste the copied address | "This job no longer exists." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
