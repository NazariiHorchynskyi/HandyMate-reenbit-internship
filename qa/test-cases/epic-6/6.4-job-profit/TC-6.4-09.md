# TC-6.4-09: When the expenses equal the Invoice before tax the result is "Profit $0.00" in green, not a Loss

| Field | Value |
|---|---|
| **ID** | TC-6.4-09 |
| **Title** | When the expenses equal the Invoice before tax the result is "Profit $0.00" in green, not a Loss |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC2, AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Fix fence gate`: the standard Invoice I-NNNN, no expenses |
| **Test data** | `Materials`, `174.98`; then Amount `175` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add `Materials`, `174.98` | "Invoice (before tax)" $174.98, "Expenses" $174.98; "Profit $0.00" in green; no "Loss" and no minus sign |
| 2 | Tap the `Materials` row; change Amount to `175`; tap **Save** | "Loss −$0.02" in red, with the minus sign |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
