# TC-6.4-03: Expenses lower the Profit at once; bigger expenses show "Loss" in red with a minus sign

| Field | Value |
|---|---|
| **ID** | TC-6.4-03 |
| **Title** | Expenses lower the Profit at once; bigger expenses show "Loss" in red with a minus sign |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC2, AC5, AC7 |
| **Priority** | High |
| **Pre-conditions** | Job `Unclog drain` with the Pending standard Invoice and no expenses (TC-6.4-02) |
| **Test data** | The standard expenses; `Compressor`, `200` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add `Copper fittings`, `25.50` and `Fuel`, `15` | "Expenses" $40.50; "Profit $134.48" in green, right after each Save |
| 2 | Add `Compressor`, `200` | "Expenses" $240.50; "Loss −$65.52" in red, with the word and the minus sign |
| 3 | Delete `Compressor` | "Profit $134.48" in green again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
