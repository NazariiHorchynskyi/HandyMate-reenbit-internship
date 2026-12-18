# TC-6.4-06: Deleting the Invoice brings back "The profit shows once this job has an invoice."

| Field | Value |
|---|---|
| **ID** | TC-6.4-06 |
| **Title** | Deleting the Invoice brings back "The profit shows once this job has an invoice." |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Replace faucet` (Active, nothing yet) is open |
| **Test data** | The standard Invoice; `Fuel`, `15` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add the standard Invoice in the Job; add the expense | "Profit $159.98" |
| 2 | Open the Invoice; tap **Edit**, **Delete**, then **Delete** in the pop-up | Back on the Job: the Profit part shows only "The profit shows once this job has an invoice.", grey, in a white card; the expense is still in the Expenses part |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
