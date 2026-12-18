# TC-6.4-04: Editing the Invoice or an expense changes the Profit at once

| Field | Value |
|---|---|
| **ID** | TC-6.4-04 |
| **Title** | Editing the Invoice or an expense changes the Profit at once |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Unclog drain`: the Pending standard Invoice, expenses $40.50 (TC-6.4-03) |
| **Test data** | Quantity of `Copper pipe 1/2"`: `3`; `Fuel`: `20` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice; tap **Edit**; change the quantity; tap **Save**; go back to the Job | "Invoice (before tax)" $187.47; "Profit $146.97" |
| 2 | Open `Fuel`; change the amount to `20`; tap **Save** | "Expenses" $45.50; "Profit $141.97" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
