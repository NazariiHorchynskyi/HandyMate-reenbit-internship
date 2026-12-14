# TC-2.4-14: A document keeps its Line item after the item is edited or deleted in My Items; a deleted item leaves the Item picker

| Field | Value |
|---|---|
| **ID** | TC-2.4-14 |
| **Title** | A document keeps its Line item after the item is edited or deleted in My Items; a deleted item leaves the Item picker |
| **User story** | 2.4 My Items: manage catalog items · tasks #166 (delete an item), #170 (Item picker) |
| **Covers** | AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tax rate set (`Sales tax` 8.25%) |
| **Test data** | Item `QA keep line`, Service, $40.00, Taxable; Job `AC10 test` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In **More › My Items** add the item `QA keep line`, Service, $40, Taxable | The item is in the list |
| 2 | Create the Job `AC10 test` and an Estimate on it with `QA keep line`; Save | The Estimate (E-0008) shows `QA keep line` $40.00, Taxable; Total $43.30 |
| 3 | In My Items edit the item: name `QA keep line new`, $45, Not taxable; Save | My Items shows the new name and price |
| 4 | Open the Estimate | Unchanged: `QA keep line` $40.00, Taxable; Total $43.30 |
| 5 | In My Items tap ⋮ on `QA keep line new`, **Delete item** | The dialog "Delete QA keep line new?" with "Documents already created keep this line.", **Keep item** and **Delete** |
| 6 | Tap **Delete** | The item is gone from My Items |
| 7 | Open the Estimate | Still unchanged: `QA keep line` $40.00, Taxable; Total $43.30 |
| 8 | Tap **Edit › Choose items**, search `QA` | No `QA keep line` and no `QA keep line new` in the picker: "No items found."; tap **Cancel**, then Cancel on the form |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
