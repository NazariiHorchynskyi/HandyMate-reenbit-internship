# TC-2.5-07: A new item saved with Save to My Items unticked goes only on the Estimate, with no toast

| Field | Value |
|---|---|
| **ID** | TC-2.5-07 |
| **Title** | A new item saved with Save to My Items unticked goes only on the Estimate, with no toast |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC5, AC8 |
| **Priority** | High |
| **Pre-conditions** | A new Estimate on the Job `AC10 test`, **Choose items › Add new item** open |
| **Test data** | Item name `QA no save`; Unit price `10`; Material; Not taxable; Save to My Items unticked |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Fill in the test data, untick **Save to My Items**, tap **Save** | No toast; **Choose items** comes back with `QA no save` ticked |
| 2 | Tap **Save** in Choose items, then **Save** on the Estimate form | The Estimate has the Line item `QA no save`, M, $10.00, Not taxable |
| 3 | Open **More › My Items**, search `QA no` | "No items found.": the item isn't in My Items |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
