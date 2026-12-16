# TC-5.7-03: Only the quantity changes; Save keeps Pending, the number and the link, with the new total

| Field | Value |
|---|---|
| **ID** | TC-5.7-03 |
| **Title** | Only the quantity changes; Save keeps Pending, the number and the link, with the new total |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC3, AC12 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Edit form of `Fix kitchen sink` is open (standard items); the Invoice's link is copied |
| **Test data** | + on `Copper pipe 1/2"` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at a line | Name, price and Taxable or Not taxable can't be changed; only − / + and × |
| 2 | Tap + on `Copper pipe 1/2"` | × 3; Subtotal $187.47, Sales tax (8.25%) $12.38, Total $199.85 |
| 3 | Tap **Save** | The Invoice screen: **Pending**, the same I-NNNN and created date, Total $199.85; "The link works until MM/DD/YYYY." with the same date as before; **Copy link** |
| 4 | Paste the link into a new private tab | The Invoice page: `Copper pipe 1/2"` $12.49 × 3; Total $199.85; **Pay $199.85** |
| 5 | In the app tap **Edit**, − on `Copper pipe 1/2"`, **Save** | Back to × 2 and $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
