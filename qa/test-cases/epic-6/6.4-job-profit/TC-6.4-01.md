# TC-6.4-01: With no Invoice the Profit part shows only "The profit shows once this job has an invoice."

| Field | Value |
|---|---|
| **ID** | TC-6.4-01 |
| **Title** | With no Invoice the Profit part shows only "The profit shows once this job has an invoice." |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC1, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as Provider A. Job `Fix kitchen sink` (Active, no Estimate, no Invoice, no expenses) is open |
| **Test data** | The standard Estimate; `Copper fittings`, `25.50` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the part after Expenses | A part "Profit" with only the line "The profit shows once this job has an invoice.", grey, in a white card; no numbers |
| 2 | Add the standard Estimate and **Save**; go back to the Job | The same line; the Estimate's total isn't used |
| 3 | Add the expense | The same line; no Profit and no Loss |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
