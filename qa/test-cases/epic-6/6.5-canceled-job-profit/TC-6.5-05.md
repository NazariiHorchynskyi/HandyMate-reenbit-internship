# TC-6.5-05: A Canceled Job with no Invoice shows "Profit isn't counted for a canceled job.", not the no-invoice hint

| Field | Value |
|---|---|
| **ID** | TC-6.5-05 |
| **Title** | A Canceled Job with no Invoice shows "Profit isn't counted for a canceled job.", not the no-invoice hint |
| **User story** | #[ ] · 6.5 Profit of a canceled Job and after Move to Active |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Paint shed` (Active): no Estimate, no Invoice; the Profit part shows "The profit shows once this job has an invoice." |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **…** › **Cancel job** and confirm | The Job is Canceled |
| 2 | Look at the Profit part | Only "Profit isn't counted for a canceled job.", grey, in a white card; not "The profit shows once this job has an invoice."; no numbers |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
