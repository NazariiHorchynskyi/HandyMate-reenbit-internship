# TC-3.7-06: A search with no match shows "No jobs found for 'gutter'." and nothing else

| Field | Value |
|---|---|
| **ID** | TC-3.7-06 |
| **Title** | A search with no match shows "No jobs found for 'gutter'." and nothing else |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC11 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+jl1@[domain]` with the Jobs from the README (none has "gutter"). On **Jobs** › **Active** |
| **Test data** | `gutter` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `gutter` in the search field | "No jobs found for 'gutter'." only: no second line (no "Check the spelling."), no button, no group headings |
| 2 | Clear the field | The full Active list is back |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
