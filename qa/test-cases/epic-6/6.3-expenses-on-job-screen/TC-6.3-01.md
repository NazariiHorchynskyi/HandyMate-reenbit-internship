# TC-6.3-01: The Expenses part comes after the Invoice part and before Profit; with no expenses it shows "No expenses yet." and Add expense

| Field | Value |
|---|---|
| **ID** | TC-6.3-01 |
| **Title** | The Expenses part comes after the Invoice part and before Profit; with no expenses it shows "No expenses yet." and Add expense |
| **User story** | #[ ] · 6.3 Expenses on the Job screen |
| **Covers** | AC1, AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as Provider A. Job `Install ceiling fan` (Active) with the standard Invoice added in the Job and no expenses |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Job; scroll down | The parts go in this order: the Job card, the Customer, Visits, Estimate, Invoice, **Expenses**, **Profit** |
| 2 | Look at the Expenses part | "No expenses yet." as grey text in a white card, vertically centred, as "No estimate yet."; **Add expense** under the card: a text link on the left, as **Add visit** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
