# TC-2.5-03: A tap selects a row: light blue with a blue border and a ticked checkbox; Cancel and Save at the bottom; Add new item stays

| Field | Value |
|---|---|
| **ID** | TC-2.5-03 |
| **Title** | A tap selects a row: light blue with a blue border and a ticked checkbox; Cancel and Save at the bottom; Add new item stays |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC1, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`, with items in My Items (`Lawn mowing and edging` among them). On the Estimate form of the Job `AC10 test`, **Choose items** open |
| **Test data** | `Lawn mowing and edging` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap `Lawn mowing and edging` | The row turns light blue with a blue border; its square checkbox is ticked |
| 2 | Look at the bottom and under the search | **Cancel** and **Save** at the bottom; **Add new item** is still shown |
| 3 | Tap the row again | The row is unselected |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
