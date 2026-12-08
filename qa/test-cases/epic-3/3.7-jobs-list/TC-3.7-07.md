# TC-3.7-07: The Jobs list shows only the signed-in Provider's Jobs

| Field | Value |
|---|---|
| **ID** | TC-3.7-07 |
| **Title** | The Jobs list shows only the signed-in Provider's Jobs |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC14 |
| **Priority** | High |
| **Pre-conditions** | `qa+jl1@[domain]` has the Jobs from the README. Signed in as account B `qa+5@[domain]` |
| **Test data** | `lawn` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Jobs**; look at **Active**, **Completed** and **Canceled** | None of the Jobs of `qa+jl1@[domain]` (e.g. `Mow the lawn`, `Patch drywall`) |
| 2 | In **Active**, type `lawn` | "No jobs found for 'lawn'." (unless account B has its own Job with "lawn") |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
