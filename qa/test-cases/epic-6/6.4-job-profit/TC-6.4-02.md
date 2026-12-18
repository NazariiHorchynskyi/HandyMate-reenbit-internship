# TC-6.4-02: With an Invoice and no expenses the Profit equals the Invoice before tax, in green, with "Only you see the profit."

| Field | Value |
|---|---|
| **ID** | TC-6.4-02 |
| **Title** | With an Invoice and no expenses the Profit equals the Invoice before tax, in green, with "Only you see the profit." |
| **User story** | #[ ] · 6.4 Job Profit |
| **Covers** | AC2, AC4, AC7 |
| **Priority** | High |
| **Pre-conditions** | Job `Unclog drain` (Active, no Estimate, no Invoice, no expenses) is open |
| **Test data** | The standard Invoice |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add invoice**; add the standard items; tap **Save**; go back to the Job | The Profit part shows "Invoice (before tax)" $174.98, "Expenses" $0.00 and "Profit $174.98" in green |
| 2 | Look under the card | A caption under the card, not a row in it: a lock icon and "Only you see the profit."; the word "Expected" appears nowhere |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
