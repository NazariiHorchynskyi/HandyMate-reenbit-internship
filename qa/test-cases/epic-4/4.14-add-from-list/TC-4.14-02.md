# TC-4.14-02: Choose job lists only Active Jobs with no Estimate and no Invoice, newest first

| Field | Value |
|---|---|
| **ID** | TC-4.14-02 |
| **Title** | Choose job lists only Active Jobs with no Estimate and no Invoice, newest first |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs described in the README; More › **Estimates & Invoices** is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add estimate**; tap the **Job** field | **Choose job** opens as a bottom sheet over the form, with a "Search jobs" field and the jobs as cards |
| 2 | Look at the list | Exactly two cards: `Mow the lawn` first, then `Trim hedges` |
| 3 | Look for the other Jobs | Not listed: `Wash windows` (Canceled), `Fix AC unit` and the other Jobs with an Estimate, `Repair deck boards` (Invoice, if built) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Failed |
| **Bug ID** | BUG-020 |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
