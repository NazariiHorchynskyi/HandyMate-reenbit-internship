# TC-6.5-03: Move to Active brings back the Pending documents and the Profit with all the expenses

| Field | Value |
|---|---|
| **ID** | TC-6.5-03 |
| **Title** | Move to Active brings back the Pending documents and the Profit with all the expenses |
| **User story** | #[ ] · 6.5 Profit of a canceled Job and after Move to Active |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Job `Replace water valve` is Canceled, expenses $50.00 (TC-6.5-02) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **…** › **Move to Active** | The Job is Active; the Estimate and the Invoice are Pending |
| 2 | Look at the Profit part | "Invoice (before tax)" $174.98, "Expenses" $50.00, "Profit $124.98"; nothing had to be typed again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
