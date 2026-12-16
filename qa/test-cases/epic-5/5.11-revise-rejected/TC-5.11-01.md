# TC-5.11-01: Revise opens the Invoice form with the comment pinned on top; Save is active with no changes

| Field | Value |
|---|---|
| **ID** | TC-5.11-01 |
| **Title** | Revise opens the Invoice form with the comment pinned on top; Save is active with no changes |
| **User story** | #[ ] · 5.11 Revise a Rejected Invoice |
| **Covers** | AC1, AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix bathroom fan` with the Rejected Invoice (see the README) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice; tap **Revise** | The Invoice form opens; "QA asked: “Can you do $170?”" is pinned on top |
| 2 | Look at the form | The same I-NNNN and created date; `AC repair` × 1 and `Copper pipe 1/2"` × 2, with − / + and ×; Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36; **Cancel** and **Save** at the bottom; no **Delete** |
| 3 | Look at **Save** | Active, with no changes |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: needs a Rejected Invoice; Stories 5.10 and 5.11 aren't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
