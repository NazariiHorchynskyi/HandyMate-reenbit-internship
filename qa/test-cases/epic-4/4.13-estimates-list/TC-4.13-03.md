# TC-4.13-03: An Estimate card shows the Job title, total, Customer, address, number and date, status and ›

| Field | Value |
|---|---|
| **ID** | TC-4.13-03 |
| **Title** | An Estimate card shows the Job title, total, Customer, address, number and date, status and › |
| **User story** | 4.13 Estimates list in Estimates & Invoices |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Estimates described in the README; the **Estimates** tab is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the `Fix AC unit` card | `Fix AC unit` in bold; $187.36 at the top right; `QA Customer A`; `14 Oak St, Austin, TX 78701`; "E-NNNN · MM/DD/YYYY"; the **Approved** label; › on the right |
| 2 | Look at the `Seal driveway cracks` card | `QA Lakeside Rentals`; no address line; $162.38; the **Pending** label |
| 3 | Look at the card with the long title | The whole title wraps onto more lines, not cut off with "…"; the total stays at the top right |
| 4 | Look at the `Install ceiling fan` card | The **Canceled** label |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
