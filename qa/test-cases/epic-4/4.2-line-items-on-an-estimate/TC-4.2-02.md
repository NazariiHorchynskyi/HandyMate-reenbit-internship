# TC-4.2-02: Picked items become Line items in tap order, an item already added is grey in the picker; the row look; − / + and ✕ change the totals at once; Cancel brings nothing back as saved

| Field | Value |
|---|---|
| **ID** | TC-4.2-02 |
| **Title** | Picked items become Line items in tap order, an item already added is grey in the picker; the row look; − / + and ✕ change the totals at once; Cancel brings nothing back as saved |
| **User story** | #245 · 4.2 Line items on an Estimate |
| **Covers** | AC5, AC7, AC12, AC13, AC14, AC15 |
| **Priority** | High |
| **Pre-conditions** | The "New estimate" form of Job J1 is open, with no items |
| **Test data** | Tap order: `Mulch, 3 cubic yards`, then `Lawn mowing and edging` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | **Choose items**, tick `Mulch, 3 cubic yards`, then `Lawn mowing and edging`, **Save** | Two Line items, Mulch first, then Lawn mowing |
| 2 | Look at a row | Round S or M badge on the left: S (Service) amber, M (Material) blue (BA decision, 9 Dec 2026); the name in bold, the unit price under it, under the price **Taxable** (green) or **Not taxable** (grey text on a light grey fill, no outline); on the right a − / + stepper with 1; a ✕ in the top-right corner above the stepper |
| 3 | **Choose items** again, try to tick `Mulch, 3 cubic yards` | Mulch and Lawn mowing are grey in the list and can't be ticked; **Save** stays inactive; close the picker with ✕ |
| 4 | Tap + on a row twice | The quantity is 3; Subtotal, tax and Total change at once |
| 5 | Tap − until it stops | The quantity stops at 1; − can't go lower |
| 6 | Tap ✕ on the last row, then **Choose items** | The row is gone; the totals change at once; in the picker that item is no longer grey and can be ticked; close the picker with ✕ |
| 7 | Tap **Cancel**, then **Discard** | The form closes; the Job still shows "No estimate yet.": nothing was saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-09 |
