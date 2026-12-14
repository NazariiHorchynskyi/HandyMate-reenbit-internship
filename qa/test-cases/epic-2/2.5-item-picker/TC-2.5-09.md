# TC-2.5-09: Without a connection, Save in the Add new item form keeps what was typed and Try again saves it

| Field | Value |
|---|---|
| **ID** | TC-2.5-09 |
| **Title** | Without a connection, Save in the Add new item form keeps what was typed and Try again saves it |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | The Estimate of TC-2.5-07, **Edit › Choose items › Add new item** open |
| **Test data** | Item name `QA offline`; Unit price `5`; Service; Taxable; Save to My Items ticked |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Fill in the test data; turn on Airplane mode; tap **Save** | The form stays with everything typed; "Couldn't save. Check your signal and try again. Nothing you typed is lost." and **Try again** |
| 2 | Turn off Airplane mode, wait for the signal, tap **Try again** | The item is saved: the toast "Saved to My Items."; **Choose items** comes back with `QA offline` ticked |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
