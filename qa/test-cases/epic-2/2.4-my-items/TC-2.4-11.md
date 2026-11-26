# TC-2.4-11: "Discard changes?" asks before changes are lost; Keep editing keeps them

| Field | Value |
|---|---|
| **ID** | TC-2.4-11 |
| **Title** | "Discard changes?" asks before changes are lost; Keep editing keeps them |
| **User story** | 2.4 My Items: manage catalog items · task #193 |
| **Covers** | AC11 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **My Items**. iPhone: `AC repair` $175.00; Android: `Copper pipe 1/2"` $12.00 |
| **Test data** | iPhone: price `180` · Android: price `20` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the item; change the price; tap **Cancel** | A dialog "Discard changes?" with "Your changes will be lost.", **Keep editing** (filled blue) and **Discard** (white, red text and border) |
| 2 | Tap **Keep editing** | The dialog closes; the form shows the new price |
| 3 | Tap **Cancel**, then **Discard** | The form closes; the list shows the old price ($175.00 · $12.00) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
