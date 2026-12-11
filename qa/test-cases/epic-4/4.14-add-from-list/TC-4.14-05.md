# TC-4.14-05: Choosing a job fills the Job field, the title under "Estimate" and the For card; another job can be chosen and the items stay

| Field | Value |
|---|---|
| **ID** | TC-4.14-05 |
| **Title** | Choosing a job fills the Job field, the title under "Estimate" and the For card; another job can be chosen and the items stay |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC7, AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. More › **Estimates & Invoices** is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add estimate**; tap **Choose items**, tick `AC repair`, tap **Save** | The Line item `AC repair` × 1; Total $162.38 |
| 2 | Tap the **Job** field; tap `Trim hedges` | The sheet closes; the Job field shows only `Trim hedges`; `Trim hedges` in bold under "Estimate"; the For card shows `QA Customer A`, `14 Oak St, Austin, TX 78701` and `(512) 555-0147` |
| 3 | Tap the **Job** field; tap `Mow the lawn` | The Job field and the title under "Estimate" show `Mow the lawn`; the For card shows `QA Customer B` with no address and no phone; `AC repair` × 1 is still there, Total $162.38 |
| 4 | Tap **‹ Estimates**, then **Discard** | The Estimates list; no new Estimate |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
