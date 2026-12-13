# TC-4.2-01: The Item picker: its parts, ticking and unticking, Save inactive with nothing ticked, ticks kept after a search, Cancel and ✕ add nothing

| Field | Value |
|---|---|
| **ID** | TC-4.2-01 |
| **Title** | The Item picker: its parts, ticking and unticking, Save inactive with nothing ticked, ticks kept after a search, Cancel and ✕ add nothing |
| **User story** | #245 · 4.2 Line items on an Estimate |
| **Covers** | AC1, AC2, AC3, AC4, AC6 |
| **Priority** | High |
| **Pre-conditions** | The "New estimate" form of Job J1 is open, with no items |
| **Test data** | My Items: `Lawn mowing and edging`, `Hedge trimming`, `Mulch, 3 cubic yards`; search `mulch` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Choose items** | A bottom sheet over the form with the title "Choose items" |
| 2 | Look at the sheet | A search field; right under it a full-width **Add new item** button; My Items A–Z, each row with a square checkbox; **Cancel** and **Save** at the bottom; **Save** inactive |
| 3 | Tap `Hedge trimming` | Its checkbox is ticked; the row is light blue with a blue border; **Save** is active |
| 4 | Tap `Hedge trimming` again | Unticked; the row looks as before; **Save** inactive |
| 5 | Tick `Hedge trimming`, search `mulch`, tick `Mulch, 3 cubic yards`, clear the search | Both rows are still ticked |
| 6 | Tap **Cancel** | The sheet closes; the form still has no items |
| 7 | Open **Choose items** again, tick one item, tap ✕ | The sheet closes; nothing is added |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-09 |
