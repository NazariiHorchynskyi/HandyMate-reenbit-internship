# TC-4.14-07: After Save the list opens with the new Estimate on top; it is on the Job, and the Job leaves Choose job

| Field | Value |
|---|---|
| **ID** | TC-4.14-07 |
| **Title** | After Save the list opens with the new Estimate on top; it is on the Job, and the Job leaves Choose job |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. More › **Estimates & Invoices** is open |
| **Test data** | `AC repair` × 1, `Copper pipe 1/2"` × 2 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add estimate**; choose `Trim hedges`; add the items; tap **+** on `Copper pipe 1/2"` once; tap **Save** | The Estimates list opens; the new card is on top under "Today": `Trim hedges`, $187.36, `QA Customer A`, the address, "E-NNNN · MM/DD/YYYY" with today's date, **Pending** |
| 2 | Tap the new card | The Estimate screen with "‹ Estimates", **Pending**, **Edit** and **Generate link** |
| 3 | Open Jobs › `Trim hedges` | The Estimate row: "Estimate E-NNNN", today's date, $187.36, **Pending**; no **Add estimate** |
| 4 | Open More › **Estimates & Invoices** › **Add estimate**; tap the **Job** field | Choose job lists only `Mow the lawn` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: a Job with an Invoice and no Estimate stays in Choose job until Story 5.6 (Invoices on the Jobs list) |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
