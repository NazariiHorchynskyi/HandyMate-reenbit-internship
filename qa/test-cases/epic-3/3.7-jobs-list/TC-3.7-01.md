# TC-3.7-01: Jobs has the title, the Active, Completed and Canceled tabs and search, with no New Job or Estimates button

| Field | Value |
|---|---|
| **ID** | TC-3.7-01 |
| **Title** | Jobs has the title, the Active, Completed and Canceled tabs and search, with no New Job or Estimates button |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+jl1@[domain]` with the Jobs from the README. The app is closed |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the app | **Home** opens, not Jobs |
| 2 | Tap **Jobs** in the bottom bar | The title "Jobs"; the tabs **Active**, **Completed** and **Canceled**, with an underline under **Active**; a search field; the Active Jobs |
| 3 | Look at the whole screen | No New Job button (only **Add job** in the bottom bar); no button to a list of all Estimates and Invoices |
| 4 | Tap **Completed**, then **Canceled**, then **Active** | The underline moves to the tapped tab and its list shows |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
