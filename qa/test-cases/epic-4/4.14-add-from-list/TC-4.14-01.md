# TC-4.14-01: Add estimate from the list opens the form with "‹ Estimates", the Job field and an empty For card

| Field | Value |
|---|---|
| **ID** | TC-4.14-01 |
| **Title** | Add estimate from the list opens the form with "‹ Estimates", the Job field and an empty For card |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC1, AC9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. More › **Estimates & Invoices** is open on the **Estimates** tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add estimate** | The Estimate form on a full screen: "‹ Estimates", the title "New estimate"; a **Job \*** field on top showing "Choose job ›"; the For card says "For: Customer's data appears after Job is chosen."; **Save** is inactive |
| 2 | Tap **Choose items**; tick `AC repair`; tap **Save** | The Line item `AC repair` × 1; Total $162.38; **Save** is still inactive (no Job) |
| 3 | Tap **‹ Estimates**, then **Discard** | The Estimates list; no new Estimate |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Failed |
| **Bug ID** | BUG-018 |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
