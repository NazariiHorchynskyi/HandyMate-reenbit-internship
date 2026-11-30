# TC-2.4-10: An item is deleted from the ⋮ menu or the Edit form after a confirmation

| Field | Value |
|---|---|
| **ID** | TC-2.4-10 |
| **Title** | An item is deleted from the ⋮ menu or the Edit form after a confirmation |
| **User story** | 2.4 My Items: manage catalog items · task #166 |
| **Covers** | AC9, AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **My Items**. iPhone: the items `3/4" pipe` and `#2 filter`; Android: `Free estimate` and `faucet repair` |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap ⋮ on the first item, then **Delete item** | A dialog "Delete 3/4" pipe?" (the item's name) with "Documents already created keep this line.", **Keep item** (filled blue) and **Delete** (white, red text and border) |
| 2 | Tap **Keep item** | The dialog closes; the item stays in the list |
| 3 | Tap ⋮, **Delete item**, then **Delete** | The item is gone from the list; no message |
| 4 | Tap the second item's row; in the Edit form tap **Delete item**, then **Delete** | The same dialog with that name; the form closes, My Items is shown, the item is gone; no message |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
