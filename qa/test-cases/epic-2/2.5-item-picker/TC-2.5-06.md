# TC-2.5-06: An item added from the picker stays in My Items after its Line item is removed and after the Estimate is deleted

| Field | Value |
|---|---|
| **ID** | TC-2.5-06 |
| **Title** | An item added from the picker stays in My Items after its Line item is removed and after the Estimate is deleted |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | After TC-2.5-05: E-0008 has the Line item `QA picker test`, and the item is in My Items |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open E-0008, **Edit**, tap ✕ on `QA picker test`, Save; open My Items | The Line item is gone from E-0008; `QA picker test` is still in My Items |
| 2 | Delete E-0008; open My Items | E-0008 is gone; `QA picker test` is still in My Items |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
