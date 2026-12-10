# TC-4.2-05: Up to 20 Line items: the picker stops at 20 with "You can add N more items.", Add new item turns inactive, and the form shows "An estimate can have up to 20 items."

| Field | Value |
|---|---|
| **ID** | TC-4.2-05 |
| **Title** | Up to 20 Line items: the picker stops at 20 with "You can add N more items.", Add new item turns inactive, and the form shows "An estimate can have up to 20 items." |
| **User story** | #245 · 4.2 Line items on an Estimate |
| **Covers** | AC18, AC19, AC20 |
| **Priority** | Medium |
| **Pre-conditions** | Job J5 with no Estimate; My Items has at least 21 items (an item already on the Estimate can't be ticked again, BA decision, 2 Dec 2026) |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | **Add estimate**, add 10 items; **Choose items** again, tick 5, **Save** | 15 Line items |
| 2 | **Choose items**, tick items one by one | 5 rows can be ticked; when 5 are ticked **Add new item** is inactive; a tap on a 6th row doesn't tick it and "An estimate can have up to 20 items." shows above the buttons (BA decision, 10 Dec 2026) |
| 3 | **Save** in the picker | 20 Line items on the form |
| 4 | Look under **Choose items** | **Choose items** is inactive; "An estimate can have up to 20 items." under it |
| 5 | Remove one row with ✕ | **Choose items** is active again; the line under it is gone |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS [ ], Safari · Samsung Galaxy A31, Android [ ], Chrome |
| **Status** | Not run |
| **Bug ID** |  |
| **Tested by · Date** |  |

