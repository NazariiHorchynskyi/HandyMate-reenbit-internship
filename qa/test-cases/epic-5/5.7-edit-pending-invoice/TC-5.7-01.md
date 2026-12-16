# TC-5.7-01: Edit opens the Invoice form with the saved items, − / +, ×, Choose items, Delete, Cancel and Save

| Field | Value |
|---|---|
| **ID** | TC-5.7-01 |
| **Title** | Edit opens the Invoice form with the saved items, − / +, ×, Choose items, Delete, Cancel and Save |
| **User story** | #439 · 5.7 Edit a Pending Invoice, choose and add items |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix kitchen sink` with the standard Invoice, saved as **Pending**; **Generate link** tapped and the link copied |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Fix kitchen sink` › the Invoice row | The Invoice screen: "‹ Job", the title "Invoice I-NNNN" and **Edit** on the right of the header; the **Pending** label |
| 2 | Tap **Edit** | The Invoice form opens full screen; the number I-NNNN and the created date (not "Number and date after Save"); "Due on receipt" |
| 3 | Look at the items | `AC repair` × 1 and `Copper pipe 1/2"` × 2; each line has − / + for the quantity and × to remove it; **Choose items** under the lines |
| 4 | Look under the totals | Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36; **Delete**, full width with a red outline; **Cancel** and **Save** at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
