# TC-3.7-02: Each empty tab shows its own text

| Field | Value |
|---|---|
| **ID** | TC-3.7-02 |
| **Title** | Each empty tab shows its own text |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC10 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the new account `qa+jl2@[domain]` with no Jobs. On **Home** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Jobs** | **Active** is selected: "No active jobs yet." and "Tap Add job to create one." |
| 2 | Tap **Completed** | "No completed jobs yet." and "Paid jobs show up here." |
| 3 | Tap **Canceled** | "No canceled jobs yet." only, with no second line |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Failed |
| **Bug ID** | [BUG-010](../../../bugs/epic-3/3.7-jobs-list/BUG-010.md) |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
