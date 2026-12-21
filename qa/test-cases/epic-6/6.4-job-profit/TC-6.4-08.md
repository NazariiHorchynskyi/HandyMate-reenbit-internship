# TC-6.4-08: After the Customer pays online the Job is Completed and the Profit stays and still changes with expenses

| Field | Value |
|---|---|
| **ID** | TC-6.4-08 |
| **Title** | After the Customer pays online the Job is Completed and the Profit stays and still changes with expenses |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC2, AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Repair gate`: the standard Invoice I-NNNN, Pending, and the standard expenses, "Profit $134.48" |
| **Test data** | `Parking`, `10` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice; tap **Generate link**, then **Copy link**; in a private tab tap **Pay $187.36**, then **Pay** | The Customer's page shows the Invoice as paid |
| 2 | In the app open the Job | The Job is Completed; the Invoice is Paid; "Invoice (before tax)" $174.98, "Expenses" $40.50, "Profit $134.48" in green |
| 3 | Add `Parking`, `10` | "Expenses" $50.50; "Profit $124.48" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
