# TC-3.7-03: An Active row shows the description, Customer, address, visit date and purpose; a tap opens the Job

| Field | Value |
|---|---|
| **ID** | TC-3.7-03 |
| **Title** | An Active row shows the description, Customer, address, visit date and purpose; a tap opens the Job |
| **User story** | 3.7 Jobs list: tabs, groups and search |
| **Covers** | AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+jl1@[domain]` with the Jobs from the README. On **Jobs** › **Active** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the row `Fix leaking tap` | `Fix leaking tap` in bold; `QA Customer A`; `14 Oak St, Austin, TX 78701`; D's date as MM/DD/YYYY; `Replace washer` on its own line; › on the right |
| 2 | Look at the row `Mow the lawn` (no address) | No address line and no empty gap |
| 3 | Look at the row `Replace water heater` (long purpose) | The purpose takes one line and ends with "…"; the description, Customer and address aren't cut off |
| 4 | Look at all rows | No status chip and no Estimate or Invoice status; no **⋯** or ⋮ button |
| 5 | Tap the row `Mow the lawn` | The Job screen of `Mow the lawn` opens |
| 6 | Tap **‹ Jobs** | **Jobs** › **Active** opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
