# TC-4.2-04: Line items and My Items don't change each other

| Field | Value |
|---|---|
| **ID** | TC-4.2-04 |
| **Title** | Line items and My Items don't change each other |
| **User story** | #245 · 4.2 Line items on an Estimate |
| **Covers** | AC17 |
| **Priority** | Medium |
| **Pre-conditions** | Job J1 has a saved Pending Estimate with `Lawn mowing and edging` $65.00 |
| **Test data** | New price in My Items: $70.00 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In My Items change `Lawn mowing and edging` to $70.00, **Save** | Saved in My Items |
| 2 | Open the Estimate of J1 | The row still shows $65.00; the totals are the same |
| 3 | **Edit**, change its quantity to 2, **Save** | Saved; the row shows $65.00 × 2 |
| 4 | Open My Items | `Lawn mowing and edging` is $70.00; nothing about quantity |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Note:** put the price back to $65.00 after the case.
