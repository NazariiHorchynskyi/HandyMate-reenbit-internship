# TC-3.8-04: Tapping a card opens the Job with "‹ Home"; See all jobs opens Jobs on Active

| Field | Value |
|---|---|
| **ID** | TC-3.8-04 |
| **Title** | Tapping a card opens the Job with "‹ Home"; See all jobs opens Jobs on Active |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC15, AC16 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. At least one card on Home |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap a card | The Job screen of that Visit, with "‹ Home" on the left |
| 2 | Tap "‹ Home" | Back on Home |
| 3 | Look under the cards | **See all jobs**: light blue, as wide as the cards, with space above it |
| 4 | Tap **See all jobs** | The Jobs list on the **Active** tab |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |
