# TC-2.5-02: The picker rows look like My Items rows, sorted A–Z, with a square checkbox; nothing can be edited from the picker

| Field | Value |
|---|---|
| **ID** | TC-2.5-02 |
| **Title** | The picker rows look like My Items rows, sorted A–Z, with a square checkbox; nothing can be edited from the picker |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC1, AC11 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`, with items in My Items (`Lawn mowing and edging` among them). On the Estimate form of the Job `AC10 test`, **Choose items** open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Clear the search and compare the list with **More › My Items** | Items A–Z; each row with the S or M badge, the name, the price and the tax status, as in My Items |
| 2 | Look at the right end of the rows | A square checkbox, not ⋮ |
| 3 | Look for an edit action or a link to My Items | None in the picker |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
