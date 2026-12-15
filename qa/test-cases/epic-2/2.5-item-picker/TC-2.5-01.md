# TC-2.5-01: Search in the picker: part of the name, any case, words in any order; no match shows "No items found." and Add new item stays

| Field | Value |
|---|---|
| **ID** | TC-2.5-01 |
| **Title** | Search in the picker: part of the name, any case, words in any order; no match shows "No items found." and Add new item stays |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC1, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`, with items in My Items (`Lawn mowing and edging` among them). On the Estimate form of the Job `AC10 test`, **Choose items** open |
| **Test data** | `mow`; `MOWING lawn`; `xyzq` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `mow` in the search | Only items with "mow" in the name, such as `Lawn mowing and edging`; the list updates from the first letter as you type |
| 2 | Clear the search, type `MOWING lawn` | `Lawn mowing and edging` is found |
| 3 | Clear the search, type `xyzq` | "No items found."; **Add new item** is still shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
