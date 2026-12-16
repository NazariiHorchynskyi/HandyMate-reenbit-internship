# TC-5.1-01: Approving the Estimate creates a Pending Invoice with the next number

| Field | Value |
|---|---|
| **ID** | TC-5.1-01 |
| **Title** | Approving the Estimate creates a Pending Invoice with the next number |
| **User story** | #254 · 5.1 Invoice created automatically when the Estimate is approved |
| **Covers** | AC1, AC2, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Replace garbage disposal` for `QA Customer A` with the shared standard Estimate (see README); the Estimate's link is copied |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | More › **Estimates & Invoices** › **Invoices**; note the highest I-NNNN | — |
| 2 | Paste the Estimate's link into a private tab; tap **Approve**, then **Yes, approve** | "You approved this estimate on MM/DD/YYYY." (today) |
| 3 | In the app open Jobs › `Replace garbage disposal`; look at the Estimate and Invoice parts | Estimate row **Approved**; Invoice row "Invoice I-NNNN", higher than every number on the Invoices tab (the highest + 1 unless the last Invoice was deleted: a deleted number isn't used again), "Created" today, $187.36, **Pending**, ›; no **Add invoice** |
| 4 | Open More › **Estimates & Invoices** › **Invoices** | The new Invoice is on top under today: I-NNNN, `QA Customer A`, $187.36, **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
