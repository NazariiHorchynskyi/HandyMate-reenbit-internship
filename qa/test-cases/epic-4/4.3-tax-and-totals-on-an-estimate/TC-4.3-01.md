# TC-4.3-01: Subtotal, tax on Taxable items only (half-up to the cent) and Total are right and update at once; with no Taxable item there is no tax line on the form (the Customer's page: TC-4.3-02)

| Field | Value |
|---|---|
| **ID** | TC-4.3-01 |
| **Title** | Subtotal, tax on Taxable items only (half-up to the cent) and Total are right and update at once; with no Taxable item there is no tax line on the form (the Customer's page: TC-4.3-02) |
| **User story** | #246 · 4.3 Tax and totals on an Estimate |
| **Covers** | AC1, AC2, AC3, AC4, AC5 |
| **Priority** | High |
| **Pre-conditions** | Tax & time zone: `Sales tax`, 8.25%. The "New estimate" form of Job J1 is open |
| **Test data** | `Lawn mowing and edging` $65.00 Not taxable; `Hedge trimming` $120.00 Not taxable; `Mulch, 3 cubic yards` $90.00 Taxable |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add the two Not taxable items | Subtotal $185.00; no tax line; Total $185.00 |
| 2 | Add `Mulch, 3 cubic yards` | Subtotal $275.00; "Sales tax (8.25%)" $7.43 (8.25% of $90.00 = $7.425, rounded up); Total $282.43 |
| 3 | Tap the tax line | Nothing happens: it can't be changed on the Estimate |
| 4 | + on Mulch (quantity 2) | At once: Subtotal $365.00; tax $14.85; Total $379.85 |
| 5 | ✕ on Mulch | At once: no tax line; Subtotal and Total $185.00 |
| 6 | Tap **Cancel**, then **Discard** | The form closes; Job J1 has no Estimate |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** |  |
