# TC-2.5-04: Add new item: Save on an empty form shows an error under each field; "Discard changes?" asks before a typed name is lost

| Field | Value |
|---|---|
| **ID** | TC-2.5-04 |
| **Title** | Add new item: Save on an empty form shows an error under each field; "Discard changes?" asks before a typed name is lost |
| **User story** | 2.5 Item picker · tasks #168–#170 (the picker), #171–#173 (Add new item), #361 (4.2-T2 Choose items: Cancel and Save, square checkbox) |
| **Covers** | AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`, with items in My Items (`Lawn mowing and edging` among them). On the Estimate form of the Job `AC10 test`, **Choose items** open |
| **Test data** | Item name `QA picker test` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add new item**, then **Save** without filling anything | Nothing is saved; an error in words under Item name, Unit price, Type and Tax status; the cursor goes to Item name |
| 2 | Type `QA picker test` in Item name, tap **Cancel** | The dialog "Discard changes?" with a button that keeps you in the form |
| 3 | Tap the button that keeps you in the form | The form stays with `QA picker test` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Android not run |
| **Status** | Passed (iPhone) |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-14 |
