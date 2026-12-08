# TC-3.2-01: Choose customer opens as a full screen with "‹ New job", the title, a search field and New customer at the bottom

| Field | Value |
|---|---|
| **ID** | TC-3.2-01 |
| **Title** | Choose customer opens as a full screen with "‹ New job", the title, a search field and New customer at the bottom |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC1, AC9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the **Customer** row | A full screen opens (not a sheet): "‹ New job" on the left, the title "Choose customer", a search field at the top |
| 2 | Look at the bottom of the screen | **New customer** is pinned at the bottom, with no "+" sign |
| 3 | Scroll the list down and up | **New customer** stays visible all the time |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
