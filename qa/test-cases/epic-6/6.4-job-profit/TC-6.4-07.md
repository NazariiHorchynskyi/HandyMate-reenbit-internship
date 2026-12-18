# TC-6.4-07: The Customer's pages and the email never show the expenses or the Profit

| Field | Value |
|---|---|
| **ID** | TC-6.4-07 |
| **Title** | The Customer's pages and the email never show the expenses or the Profit |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC9 (and Story 6.1 AC14) |
| **Priority** | Medium |
| **Pre-conditions** | Job `Fix kitchen sink` (a Pending Estimate and `Copper fittings`, TC-6.4-01); Job `Unclog drain` (the Paid Invoice with its link and expenses, TC-6.4-05) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In `Fix kitchen sink` open the Estimate; tap **Generate link**, then **Copy link**; open it in a private tab | The Customer's page shows the items and totals; no "Expenses", no "Copper fittings", no Profit or Loss |
| 2 | Open the Invoice link of `Unclog drain` in a private tab | The paid Invoice; no expenses, no Profit or Loss |
| 3 | Open the email "QA Customer A rejected invoice I-NNNN" of TC-6.4-05 in the mailbox of Provider A | No expenses and no Profit or Loss in the email |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
