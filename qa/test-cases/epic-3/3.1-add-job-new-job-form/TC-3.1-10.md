# TC-3.1-10: Without changes, ✕ closes the form at once

| Field | Value |
|---|---|
| **ID** | TC-3.1-10 |
| **Title** | Without changes, ✕ closes the form at once |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC13 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **Customers** |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add job**, change nothing, tap ✕ | The form closes at once, with no question |
| 2 | Tap **Add job**, change nothing, tap **Cancel** | The form closes at once, with no question |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
