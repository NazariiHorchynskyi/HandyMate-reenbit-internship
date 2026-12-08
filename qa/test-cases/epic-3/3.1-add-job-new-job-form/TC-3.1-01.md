# TC-3.1-01: Add job is a blue pill in the bottom bar and opens the New job form from any screen

| Field | Value |
|---|---|
| **ID** | TC-3.1-01 |
| **Title** | Add job is a blue pill in the bottom bar and opens the New job form from any screen |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC1, AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **Customers** |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the bottom bar | Jobs, **Add job**, Customers and More (Home isn't there yet: tabs appear as their screens are delivered). **Add job** is a blue pill in the middle, with the label only and no "+" |
| 2 | Tap **Add job** | The New job form slides up as a bottom sheet over Customers |
| 3 | Tap ✕ | The form closes; Customers is shown |
| 4 | Open **More**, tap **Add job**, then ✕ | The same New job form opens over More and closes |
| 5 | Open **Jobs**, tap **Add job**, then ✕ | The same New job form opens over Jobs and closes |
| 6 | Look at the Jobs screen | There is no other New Job button: Add job in the bar is the only way to create a Job |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-01 |
