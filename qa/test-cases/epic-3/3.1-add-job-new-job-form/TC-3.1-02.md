# TC-3.1-02: The New job form has its title, four parts in order, and Save is always active

| Field | Value |
|---|---|
| **ID** | TC-3.1-02 |
| **Title** | The New job form has its title, four parts in order, and Save is always active |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC3, AC8, AC9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the top of the form | The title "New job" and ✕ at the top right |
| 2 | Look at the parts from top to bottom | Customer \*, Address, Job description \*, Visits \* |
| 3 | Look at the Customer row | The grey hint "Choose customer" and › on the right |
| 4 | Look at the Visits part | **Add visit**, and no Visits yet |
| 5 | Look at the bottom | **Cancel** and **Save**; **Save** looks active although nothing is filled in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-01 |
