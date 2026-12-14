# TC-2.5-08: Cancel in the picker adds nothing and doesn't keep the selection

| Field | Value |
|---|---|
| **ID** | TC-2.5-08 |
| **Title** | Cancel in the picker adds nothing and doesn't keep the selection |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC9 |
| **Priority** | Medium |
| **Pre-conditions** | The Estimate of TC-2.5-07, **Edit › Choose items** open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tick any item, tap **Cancel** | Back on the form; nothing is added |
| 2 | Open **Choose items** again | No item is ticked |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
