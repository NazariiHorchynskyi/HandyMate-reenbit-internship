# TC-5.1-04: The Customer's data can't be edited on the Invoice; changes in My Items don't change it

| Field | Value |
|---|---|
| **ID** | TC-5.1-04 |
| **Title** | The Customer's data can't be edited on the Invoice; changes in My Items don't change it |
| **User story** | #254 · 5.1 Invoice created automatically when the Estimate is approved |
| **Covers** | AC5, AC6 |
| **Priority** | Medium |
| **Pre-conditions** | TC-5.1-01 done |
| **Test data** | `AC repair` in My Items: $160.00, then back to $150.00 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the Invoice screen tap **Edit** | The form "Invoice I-NNNN"; the For card is plain text, with no fields and nothing to tap |
| 2 | Tap **Cancel**. In More › **My Items** change `AC repair` to $160.00, tap **Save** | My Items shows `AC repair` $160.00 |
| 3 | Open the Invoice again | `AC repair` is still $150.00; Total still $187.36 |
| 4 | Change `AC repair` in My Items back to $150.00 | My Items shows `AC repair` $150.00 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
