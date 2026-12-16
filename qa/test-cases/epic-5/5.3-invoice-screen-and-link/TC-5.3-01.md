# TC-5.3-01: The Pending Invoice screen from the Job shows everything top to bottom

| Field | Value |
|---|---|
| **ID** | TC-5.3-01 |
| **Title** | The Pending Invoice screen from the Job shows everything top to bottom |
| **User story** | #256 · 5.3 Invoice screen, Generate link and Copy link |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Fix leaking faucet` with its Pending Invoice I-NNNN (standard items), no link yet (see README) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Fix leaking faucet`; tap the Invoice row | The Invoice screen; header: "‹ Job", the title "Invoice I-NNNN", **Edit** on the right; no bell |
| 2 | Look under the header | The **Pending** label |
| 3 | Look at the company block | The logo or initials, the business name, phone and address of Company profile |
| 4 | Look at the number block | "Invoice I-NNNN", under it "Created MM/DD/YYYY · Due on receipt", then `Fix leaking faucet` in bold |
| 5 | Look at the For card | The name, address and phone of `QA Customer A` |
| 6 | Look at the items | `AC repair`: S badge (amber), $150.00 × 1, Taxable; `Copper pipe 1/2"`: M badge (blue), $12.49 × 2, Not taxable |
| 7 | Look at the totals and under them | Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36; **Paid in cash** outlined, full width, under Total |
| 8 | Look at the bottom | **Generate link**, filled blue, pinned at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
