# TC-4.1-01: Add estimate opens a full-screen blank form filled from the Job; Save inactive

| Field | Value |
|---|---|
| **ID** | TC-4.1-01 |
| **Title** | Add estimate opens a full-screen blank form filled from the Job; Save inactive |
| **User story** | #244 · 4.1 Estimate form from a Job |
| **Covers** | AC1, AC3, AC4, AC5, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Company profile has a business name, a phone and an address. Job J1 of Customer A (with an address and a phone), Active, no Estimate |
| **Test data** | Job J1 `Estimate test 1` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Job | The Estimate part shows "No estimate yet." and **Add estimate** |
| 2 | Tap **Add estimate** | A full screen (not a bottom sheet, no tab bar): "‹ Job" on the left, "New estimate" as the title |
| 3 | Look at the top of the form | The logo or initials, the business name, phone and address from Company profile |
| 4 | Look under the company block | "Estimate" in bold, and under it "Number and date after Save" instead of a number and date; the Job J1 `Estimate test 1` in bold |
| 5 | Look at the **For** card | Customer A's name, address and phone; nothing to tap or change, no Customer picker |
| 6 | Look at the items and the totals | Two empty grey rows ("Item", "$0.00 × 0"); **Choose items** filled blue; Subtotal and Total $0.00 |
| 7 | Look at the bottom | **Cancel** and **Save** side by side, fixed at the bottom; **Save** is inactive |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone (step 6 failed first, Passed on the BUG-016 retest of 2026-12-15); Android not run |
| **Bug ID** | [BUG-016](../../../bugs/epic-4/4.1-estimate-form-from-a-job/BUG-016.md) (#512) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-09, retest 2026-12-15 |
