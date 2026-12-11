# TC-4.14-08: With no Job to choose, Add estimate shows "No jobs without an estimate or an invoice." and the form doesn't open

| Field | Value |
|---|---|
| **ID** | TC-4.14-08 |
| **Title** | With no Job to choose, Add estimate shows "No jobs without an estimate or an invoice." and the form doesn't open |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. TC-4.14-07 done: `Mow the lawn` is the only Job that can get an Estimate |
| **Test data** | `AC repair` × 1 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add an Estimate for `Mow the lawn` from the list and save it | The list opens with the `Mow the lawn` Estimate on top |
| 2 | Tap **Add estimate** | The form doesn't open; a message "No jobs without an estimate or an invoice." and "Create a new job first." with one **OK** button |
| 3 | Tap **OK** | The message closes; the Estimates list is as before |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: a Job with an Invoice and no Estimate stays in Choose job until Story 5.6 (Invoices on the Jobs list) |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
