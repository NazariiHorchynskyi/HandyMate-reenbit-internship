# TC-4.2-05: Up to 20 Line items: the picker stops at 20 with "An estimate can have up to 20 items.", Add new item turns inactive, and the form shows "An estimate can have up to 20 items."

| Field | Value |
|---|---|
| **ID** | TC-4.2-05 |
| **Title** | Up to 20 Line items: the picker stops at 20 with "An estimate can have up to 20 items.", Add new item turns inactive, and the form shows "An estimate can have up to 20 items." |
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
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone (step 2 failed first, Passed on the BUG-022 retest of 2026-12-15); Android not run |
| **Bug ID** | [BUG-022](../../../bugs/epic-4/4.2-line-items-on-an-estimate/BUG-022.md) (#536) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10, retest 2026-12-15 |

**Run note:** step 2 checked with 19 items on the Estimate and 1 more ticked.
