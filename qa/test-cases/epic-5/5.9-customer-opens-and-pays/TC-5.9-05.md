# TC-5.9-05: After payment the Provider sees Paid and "Paid MM/DD/YYYY" with no buttons; the Job is Completed; an email comes

| Field | Value |
|---|---|
| **ID** | TC-5.9-05 |
| **Title** | After payment the Provider sees Paid and "Paid MM/DD/YYYY" with no buttons; the Job is Completed; an email comes |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Replace kitchen faucet` was paid in TC-5.9-04 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Replace kitchen faucet` | The Job is **Completed**; the Invoice row shows **Paid** |
| 2 | Open the Invoice row | The **Paid** label; "Paid MM/DD/YYYY" under Total, with today's date; no **Edit**, no **Paid in cash**, **Generate link** or **Copy link** |
| 3 | Open More › **Estimates & Invoices** › **Invoices** | The `Replace kitchen faucet` card shows **Paid** |
| 4 | Open the inbox of Provider A's account email | An email "QA Customer A paid invoice I-NNNN, $187.36" with the Job title, the date and the total |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: the Job is Completed and the Invoice shows **Paid** with no buttons, but the "Paid MM/DD/YYYY" row under Total isn't on staging yet (5.10-T2); the email isn't checked |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
