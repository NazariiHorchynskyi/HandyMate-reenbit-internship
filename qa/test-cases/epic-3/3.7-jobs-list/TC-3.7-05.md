# TC-3.7-05: Search by part of the description, the Customer's name or phone looks only in the open tab

| Field | Value |
|---|---|
| **ID** | TC-3.7-05 |
| **Title** | Search by part of the description, the Customer's name or phone looks only in the open tab |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+jl1@[domain]` with the Jobs from the README. On **Jobs** › **Active** |
| **Test data** | `l`, then `la` and `lawn`; `customer b`; `555-0147`; `patch` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `l` in the search field | The list changes at once, without a Search button: only Active Jobs with "l" in the description or the Customer's name |
| 2 | Type on to `lawn` | Only `Mow the lawn` |
| 3 | Clear the field | The full Active list with its groups is back |
| 4 | Type `customer b` | Only the Active Jobs of `QA Customer B` (case is ignored) |
| 5 | Clear the field; type `555-0147` | Only the Active Jobs of `QA Customer A` |
| 6 | Clear the field; type `patch` | "No jobs found for 'patch'.": `Patch drywall` is Canceled, and the search looks only in Active |
| 7 | Tap **Canceled**; type `patch` in the search field | `Patch drywall` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
