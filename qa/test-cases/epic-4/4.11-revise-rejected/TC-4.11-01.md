# TC-4.11-01: Revise opens the form with the Customer's comment pinned on top, the saved items and no Delete

| Field | Value |
|---|---|
| **ID** | TC-4.11-01 |
| **Title** | Revise opens the form with the Customer's comment pinned on top, the saved items and no Delete |
| **User story** | 4.11 Revise a Rejected Estimate |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Paint front door` for `QA Customer A`: the standard Estimate, shared a day before and rejected with `Can you do $150?` (see the README) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open Jobs › `Paint front door` › the Estimate row; tap **Revise** | The Estimate form opens; "QA asked: “Can you do $150?”" is pinned on top |
| 2 | Look at the form | The number E-NNNN and the created date (not "Number and date after Save"); `AC repair` × 1 and `Copper pipe 1/2"` × 2; Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36; **Cancel** and **Save** at the bottom; no **Delete** |
| 3 | Tap **Cancel** without changing anything | The form closes with no question; the Estimate screen shows **Rejected**, the comment on top and **Revise** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
