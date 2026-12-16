# TC-5.8-06: With an Approved Estimate, Add invoice makes a new Pending Invoice at once with a new number

| Field | Value |
|---|---|
| **ID** | TC-5.8-06 |
| **Title** | With an Approved Estimate, Add invoice makes a new Pending Invoice at once with a new number |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC6, AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Replace faucet`: Estimate **Approved**, Invoice I-NNNN **Pending** (Story 5.1); note the number |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice; tap **Edit**, **Delete**, **Delete** | The Job: the Estimate part shows **Approved**; the Invoice part shows "No invoice yet." and **Add invoice** |
| 2 | Tap **Add invoice** | No form: the new Invoice screen opens at once with "‹ Job" and **Pending** |
| 3 | Look at the Invoice | A new number, the next one after the highest so far (not the deleted one); today's date; `AC repair` × 1 and `Copper pipe 1/2"` × 2; Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36 |
| 4 | Tap **‹ Job** | The Invoice part: the new I-NNNN, $187.36, **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
