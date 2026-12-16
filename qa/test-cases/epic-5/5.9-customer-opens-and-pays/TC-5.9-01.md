# TC-5.9-01: The link opens the Invoice with no sign-in: company, number, Job, For card, items, totals, Reject and Pay

| Field | Value |
|---|---|
| **ID** | TC-5.9-01 |
| **Title** | The link opens the Invoice with no sign-in: company, number, Job, For card, items, totals, Reject and Pay |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC1, AC2, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Replace kitchen faucet` with the standard Invoice, saved as **Pending**; **Generate link** tapped and the link copied |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Paste the link into a private tab | The Invoice page opens with no sign-in, no header and no tab bar |
| 2 | Look at the top | The logo or the initials, `QA Handy Services`, the phone `(512) 555-0100` as a link and `200 Main St, Austin, TX 78701` |
| 3 | Look under it | "Invoice I-NNNN", `Replace kitchen faucet` in bold and "Created MM/DD/YYYY · Due on receipt" |
| 4 | Look at the For card | `QA Customer A`, `14 Oak St, Austin, TX 78701`, `(512) 555-0147` |
| 5 | Look at the items and totals | `AC repair` with S, "$150.00 × 1", Taxable; `Copper pipe 1/2"` with M, "$12.49 × 2", Not taxable; Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36 |
| 6 | Look at the bottom | **Reject** (outlined) and **Pay $187.36** (filled blue) |
| 7 | Tap the phone of the company | The phone offers to call `(512) 555-0100`; cancel the call |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
